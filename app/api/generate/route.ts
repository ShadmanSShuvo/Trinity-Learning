import { google } from '@ai-sdk/google';
import { streamText } from 'ai';
import { createClient } from '@/utils/supabase/server';
import { getEmbeddings } from '@/lib/ai/embedding';
import { getExternalContext } from '@/lib/external';

export const maxDuration = 300;

export async function POST(req: Request) {
    const { prompt, mode } = await req.json();
    
    if (!prompt) {
        return new Response('Prompt is required', { status: 400 });
    }

    // 1. RAG: Search uploaded materials for context
    let ragContext = '';
    let contextSource = 'General Knowledge';
    
    try {
        const supabase = await createClient();
        const vectors = await getEmbeddings([prompt]);
        
        if (vectors && vectors.length > 0) {
            const { data: chunks } = await supabase.rpc('match_documents', {
                query_embedding: vectors[0],
                match_threshold: 0.4,
                match_count: 5,
            });
            
            if (chunks && chunks.length > 0) {
                ragContext = chunks.map((c: any) => 
                    `[Source: ${c.material_title || 'Course Material'}]\n${c.content_chunk}`
                ).join('\n\n---\n\n');
                contextSource = 'Uploaded Course Materials';
            }
        }
    } catch (e) {
        console.error('RAG context fetch error:', e);
    }

    // 2. Fallback to Wikipedia for external context if no internal materials
    if (!ragContext || ragContext.length < 100) {
        try {
            const wikiContext = await getExternalContext(prompt);
            if (wikiContext) {
                ragContext = wikiContext;
                contextSource = 'Wikipedia (External)';
            }
        } catch (e) {
            console.error('Wikipedia context fetch error:', e);
        }
    }

    // 3. Build grounded system prompt
    const contextBlock = ragContext 
        ? `\n\nCONTEXT FROM ${contextSource.toUpperCase()}:\n${ragContext.slice(0, 12000)}\n\nIMPORTANT: Ground your response in the above context. Cite sources when using specific information.`
        : '';

    const systemPrompt = `You are an expert academic content generator. Generate COMPREHENSIVE learning materials in Markdown.

For ${mode || 'Theory'} mode:
${mode === 'Lab' ? `- Start with "## Problem Description"
- Include "## Instructions" (numbered list)
- Provide "## Starter Code" (code block with specified language)
- Provide "## Solution Walkthrough"
- Include "## Test Cases" with example inputs and expected outputs
- Specify the programming language being used` : `- Start with "## Summary"
- Include "## Key Points" (bullet list)
- Create detailed sections with "## [Topic Name]"
- Include "## Examples" with practical illustrations
- End with "## Review Questions"`}

Output only valid Markdown. Be thorough and educational.
If you use information from the provided context, cite it as [Source: filename].${contextBlock}`;

    try {
        const result = await streamText({
            model: google('gemini-2.0-flash-lite'),
            system: systemPrompt,
            prompt: `Generate comprehensive ${mode || 'Theory'} materials for: "${prompt}"`,
        });

        return result.toTextStreamResponse();
    } catch (error: any) {
        console.error("Generation Error:", error?.message);
        return new Response(`Error: ${error?.message || 'Generation failed'}`, { status: 500 });
    }
}
