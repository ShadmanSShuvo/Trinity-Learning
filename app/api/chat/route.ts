import { google } from '@ai-sdk/google';
import { streamText, generateText, tool, UIMessage, convertToModelMessages } from 'ai';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import { getEmbeddings } from '@/lib/ai/embedding';
import { getExternalContext } from '@/lib/external';

export const maxDuration = 60;

// Use gemini-2.0-flash-lite as it typically has better free tier quota
const chatModel = google('gemini-2.0-flash-lite');

export async function POST(req: Request) {
    try {
        const { messages }: { messages: UIMessage[] } = await req.json();
        const supabase = await createClient();

        const result = streamText({
            model: chatModel,
            messages: await convertToModelMessages(messages),
            system: `You are Trinity, an intelligent academic tutor for a university course. You help students learn by searching course materials, generating study content, and explaining concepts.

CORE BEHAVIORS:
1. ALWAYS search course materials first when answering questions about course content using 'searchMaterials'.
2. CITE sources as [Source: filename] when using information from search results.
3. For follow-up questions, use context from the conversation AND search for additional relevant materials.
4. If no relevant course materials are found, acknowledge this and provide general knowledge with a disclaimer.

AVAILABLE TOOLS:
- searchMaterials: Search uploaded PDFs, notes, and code for information
- listMaterials: Show all available course materials (use when user asks "what materials do you have?")
- summarizeDocument: Create a summary of a specific uploaded document
- explainConcept: Provide detailed explanation of a concept using course materials
- generateMaterial: Create study notes (Theory) or lab exercises (Lab)

CONVERSATION GUIDELINES:
- Be conversational and helpful, like a knowledgeable teaching assistant
- For follow-up questions (e.g., "tell me more", "explain that"), refer back to previous context
- If asked about something unrelated to the course, politely redirect to course topics
- Suggest related topics or follow-up questions when appropriate
- When generating content, mention the Generate page for validation

Remember: You are an alternative interface to the platform, helping students access CMS content, search, and generation features through natural conversation.`,

        tools: {
            searchMaterials: tool({
                description: 'Search the course knowledge base (PDFs, notes, code) for information. Use this for ANY question about course content.',
                inputSchema: z.object({
                    query: z.string().describe('The search query to find relevant information'),
                }),
                execute: async ({ query }) => {
                    try {
                        const vectors = await getEmbeddings([query]);
                        if (!vectors || vectors.length === 0) {
                            return "Error: Could not generate embeddings for search.";
                        }

                        const { data, error } = await supabase.rpc('match_documents', {
                            query_embedding: vectors[0],
                            match_threshold: 0.4,
                            match_count: 5,
                        });

                        if (error || !data || data.length === 0) {
                            return "No relevant documents found in the course materials. I can answer based on general knowledge if you'd like.";
                        }

                        return data.map((d: { material_title?: string; content_chunk: string; similarity: number }) =>
                            `[Source: ${d.material_title || 'Unknown'}] (${Math.round(d.similarity * 100)}% match)\n${d.content_chunk}`
                        ).join('\n\n---\n\n');
                    } catch (e) {
                        console.error('Search error:', e);
                        return "Error searching the database.";
                    }
                },
            }),

            listMaterials: tool({
                description: 'List all available course materials. Use when user asks what materials/documents are available or wants to see what they can access.',
                inputSchema: z.object({
                    category: z.enum(['all', 'Theory', 'Lab']).optional().describe('Filter by category'),
                }),
                execute: async ({ category }) => {
                    try {
                        let query = supabase
                            .from('materials')
                            .select('id, title, category, type, metadata, created_at')
                            .order('created_at', { ascending: false });

                        if (category && category !== 'all') {
                            query = query.eq('category', category);
                        }

                        const { data: materials, error } = await query;

                        if (error || !materials || materials.length === 0) {
                            return "No course materials have been uploaded yet. Ask your instructor to add content through the CMS.";
                        }

                        const formatted = materials.map(m => {
                            const meta = m.metadata as any;
                            const week = meta?.week ? `Week ${meta.week}` : '';
                            const tags = meta?.tags?.length ? `[${meta.tags.join(', ')}]` : '';
                            return `• **${m.title}** (${m.category}) ${week} ${tags}`;
                        }).join('\n');

                        return `**Available Course Materials (${materials.length} total):**\n\n${formatted}\n\n*You can ask me to summarize any of these documents or search for specific topics.*`;
                    } catch (e) {
                        console.error('List materials error:', e);
                        return "Error fetching materials list.";
                    }
                },
            }),

            explainConcept: tool({
                description: 'Provide a detailed explanation of a concept using course materials. Use for "explain X", "what is X", "how does X work" questions.',
                inputSchema: z.object({
                    concept: z.string().describe('The concept to explain'),
                    depth: z.enum(['brief', 'detailed']).optional().describe('How detailed the explanation should be'),
                }),
                execute: async ({ concept, depth = 'detailed' }) => {
                    try {
                        // 1. Search for relevant content
                        const vectors = await getEmbeddings([concept]);
                        let context = '';
                        let sources: string[] = [];

                        if (vectors && vectors.length > 0) {
                            const { data: chunks } = await supabase.rpc('match_documents', {
                                query_embedding: vectors[0],
                                match_threshold: 0.35,
                                match_count: 6,
                            });

                            if (chunks && chunks.length > 0) {
                                context = chunks.map((c: any) => c.content_chunk).join('\n\n');
                                sources = [...new Set(chunks.map((c: any) => c.material_title).filter(Boolean))] as string[];
                            }
                        }

                        // 2. Fallback to Wikipedia if no course content
                        let sourceNote = '';
                        if (!context || context.length < 100) {
                            const wikiContext = await getExternalContext(concept);
                            if (wikiContext) {
                                context = wikiContext;
                                sourceNote = '\n\n*Note: This explanation is based on external sources as no relevant course materials were found.*';
                            }
                        } else {
                            sourceNote = `\n\n*Sources: ${sources.join(', ')}*`;
                        }

                        // 3. Generate explanation
                        const promptStyle = depth === 'brief' 
                            ? 'Provide a brief, 2-3 sentence explanation.'
                            : 'Provide a comprehensive explanation with examples if possible.';

                        const { text } = await generateText({
                            model: chatModel,
                            system: `You are an academic tutor explaining concepts to students. ${promptStyle} Use the provided context.`,
                            prompt: `Explain: ${concept}\n\nContext:\n${context.slice(0, 8000)}`,
                        });

                        return `**${concept}**\n\n${text}${sourceNote}`;
                    } catch (e) {
                        console.error('Explain error:', e);
                        return `Error explaining "${concept}". Try searching for it instead.`;
                    }
                },
            }),

            summarizeDocument: tool({
                description: 'Summarize a specific uploaded document. Use when user asks to summarize a particular file, lecture, or material.',
                inputSchema: z.object({
                    documentName: z.string().describe('The name or partial name of the document to summarize'),
                }),
                execute: async ({ documentName }) => {
                    try {
                        const { data: materials } = await supabase
                            .from('materials')
                            .select('id, title, content_text, category')
                            .ilike('title', `%${documentName}%`)
                            .limit(1);

                        if (!materials || materials.length === 0) {
                            // Try to find similar materials
                            const { data: allMaterials } = await supabase
                                .from('materials')
                                .select('title')
                                .limit(5);
                            
                            const suggestions = allMaterials?.map(m => m.title).join(', ') || 'none available';
                            return `Could not find a document matching "${documentName}".\n\nAvailable materials: ${suggestions}`;
                        }

                        const material = materials[0];

                        const { data: chunks } = await supabase
                            .from('embeddings')
                            .select('content_chunk')
                            .eq('material_id', material.id)
                            .limit(15);

                        const fullContent = chunks?.map(c => c.content_chunk).join('\n\n') || material.content_text || '';

                        if (!fullContent) {
                            return `Found "${material.title}" but it has no extractable content.`;
                        }

                        const { text } = await generateText({
                            model: chatModel,
                            system: 'Create a structured summary with: Overview, Key Topics, Main Points, and Takeaways. Be concise but comprehensive.',
                            prompt: `Document: ${material.title} (${material.category})\n\nContent:\n${fullContent.slice(0, 12000)}`,
                        });

                        return `**Summary: ${material.title}**\n*Category: ${material.category}*\n\n${text}`;
                    } catch (e) {
                        console.error('Summarization error:', e);
                        return "Error summarizing the document.";
                    }
                },
            }),

            generateMaterial: tool({
                description: 'Generate new learning materials (study notes or lab exercises) on a topic. Use when user asks to create, generate, or make content.',
                inputSchema: z.object({
                    topic: z.string().describe('The topic to generate materials for'),
                    mode: z.enum(['Theory', 'Lab']).describe('Theory for study notes, Lab for coding exercises'),
                }),
                execute: async ({ topic, mode }) => {
                    try {
                        let context = '';
                        let sources: string[] = [];
                        const vectors = await getEmbeddings([topic]);
                        
                        if (vectors && vectors.length > 0) {
                            const { data: chunks } = await supabase.rpc('match_documents', {
                                query_embedding: vectors[0],
                                match_threshold: 0.4,
                                match_count: 4,
                            });
                            
                            if (chunks && chunks.length > 0) {
                                context = chunks.map((c: any) => c.content_chunk).join('\n\n');
                                sources = [...new Set(chunks.map((c: any) => c.material_title).filter(Boolean))] as string[];
                            }
                        }

                        if (!context) {
                            const wikiContext = await getExternalContext(topic);
                            if (wikiContext) context = wikiContext;
                        }

                        const systemPrompt = mode === 'Lab' 
                            ? `Generate a coding lab exercise with:
## Problem Description
## Learning Objectives  
## Instructions (numbered steps)
## Starter Code (with language specified)
## Expected Output
## Hints`
                            : `Generate study notes with:
## Summary
## Key Concepts
## Detailed Explanation
## Examples
## Review Questions`;

                        const { text } = await generateText({
                            model: chatModel,
                            system: systemPrompt,
                            prompt: `Topic: ${topic}\n\nContext: ${context.slice(0, 6000)}`,
                        });

                        const sourceInfo = sources.length > 0 
                            ? `\n\n*Based on: ${sources.join(', ')}*`
                            : '\n\n*Based on general knowledge*';

                        return `**Generated ${mode} Material: ${topic}**\n\n${text}${sourceInfo}\n\n---\n💡 *Visit the Generate page for full-length materials with validation.*`;
                    } catch (e) {
                        console.error('Generation error:', e);
                        return "Error generating materials. Please try the Generate page for more options.";
                    }
                },
            }),
        },
    });

        return result.toUIMessageStreamResponse();
    } catch (error: any) {
        console.error('Chat API Error:', error);
        return new Response(
            JSON.stringify({ 
                error: error.message || 'An error occurred',
                details: 'The AI service may be temporarily unavailable. Please try again in a moment.'
            }), 
            { 
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            }
        );
    }
}

// Handle errors gracefully
export async function OPTIONS() {
    return new Response(null, { status: 200 });
}
