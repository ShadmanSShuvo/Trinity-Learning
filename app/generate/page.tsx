'use client';

import { useCompletion } from '@ai-sdk/react';
import { GeneratorForm } from '@/components/features/generator/generator-form';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { toast } from 'sonner';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Download, CheckCircle, XCircle, AlertTriangle, Loader2, Shield, ExternalLink } from 'lucide-react';
import { validateContentAction } from '@/actions/validate';

export default function GeneratePage() {
    const [lastPrompt, setLastPrompt] = useState("");
    const [lastMode, setLastMode] = useState<'Theory' | 'Lab'>('Theory');
    const [validationResult, setValidationResult] = useState<any>(null);
    const [isValidating, startValidation] = useTransition();

    const { completion, complete, isLoading, error } = useCompletion({
        api: '/api/generate',
        streamProtocol: 'text',
        onError: (err) => {
            toast.error('Generation Failed', { description: err.message });
        },
        onFinish: () => {
            // Reset validation when new content is generated
            setValidationResult(null);
        },
    });

    const handleGenerate = (prompt: string, mode: 'Theory' | 'Lab') => {
        setLastPrompt(prompt);
        setLastMode(mode);
        setValidationResult(null);
        complete(prompt, { body: { prompt, mode } });
    };

    const handleValidate = () => {
        if (!completion) return;
        
        startValidation(async () => {
            toast.info('Validating content...', { id: 'validation' });
            const result = await validateContentAction(
                { content: completion, prompt: lastPrompt },
                lastPrompt,
                lastMode
            );
            setValidationResult(result);
            if (result) {
                toast.success('Validation complete!', { id: 'validation' });
            } else {
                toast.error('Validation failed', { id: 'validation' });
            }
        });
    };

    const handleDownload = () => {
        if (!completion) return;
        const blob = new Blob([completion], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${lastPrompt.slice(0, 30).replace(/\s+/g, '_').toLowerCase() || 'generated_content'}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green-600 bg-green-50 border-green-200';
        if (score >= 60) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
        return 'text-red-600 bg-red-50 border-red-200';
    };

    return (
        <div className="container mx-auto max-w-7xl py-10 px-4 md:px-8">
            <div className="mb-10 text-center space-y-2">
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight lg:text-5xl bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-600">
                    Content Studio
                </h1>
                <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                    Transform concepts into comprehensive learning materials instantly.
                </p>
            </div>

            <GeneratorForm onGenerate={handleGenerate} isLoading={isLoading} />

            <div className="mt-8">
                {error && (
                    <div className="p-4 bg-red-500/10 text-red-500 rounded-lg border border-red-500/20 mb-4">
                        Error: {error.message}
                    </div>
                )}

                {(completion || isLoading) && (
                    <div className="space-y-4 animate-in fade-in duration-500">
                        {completion && (
                            <div className="flex justify-end gap-2">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={handleValidate}
                                    disabled={isValidating}
                                >
                                    {isValidating ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Shield className="mr-2 h-4 w-4" />
                                    )}
                                    Validate Content
                                </Button>
                                <Button variant="outline" size="sm" onClick={handleDownload}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Download Markdown
                                </Button>
                            </div>
                        )}

                        {/* Validation Results Panel */}
                        {validationResult && (
                            <Card className={`border-2 ${getScoreColor(validationResult.finalScore)}`}>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <Shield className="h-5 w-5" />
                                            Validation Results
                                        </span>
                                        <Badge className={`text-lg px-3 py-1 ${getScoreColor(validationResult.finalScore)}`}>
                                            {validationResult.finalScore}/100
                                        </Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* Quick Checks */}
                                    <div className="flex flex-wrap gap-3">
                                        <div className="flex items-center gap-1.5">
                                            {validationResult.syntaxValid ? (
                                                <CheckCircle className="h-4 w-4 text-green-600" />
                                            ) : (
                                                <XCircle className="h-4 w-4 text-red-600" />
                                            )}
                                            <span className="text-sm">Syntax Valid</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {validationResult.academicTone ? (
                                                <CheckCircle className="h-4 w-4 text-green-600" />
                                            ) : (
                                                <XCircle className="h-4 w-4 text-red-600" />
                                            )}
                                            <span className="text-sm">Academic Tone</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-sm">Citation Accuracy: {validationResult.citationAccuracy}%</span>
                                        </div>
                                    </div>

                                    {/* Validation Source */}
                                    {validationResult.validationSource && (
                                        <div className="p-3 bg-muted rounded-lg">
                                            <div className="text-sm font-medium mb-1">Validated Against:</div>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline">
                                                    {validationResult.validationSource.type === 'internal_rag' ? 'Course Materials' :
                                                     validationResult.validationSource.type === 'wikipedia' ? 'Wikipedia' :
                                                     'General Knowledge'}
                                                </Badge>
                                                <span className="text-sm text-muted-foreground">
                                                    {validationResult.validationSource.name}
                                                </span>
                                                {validationResult.validationSource.url && (
                                                    <a 
                                                        href={validationResult.validationSource.url} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="text-primary hover:underline flex items-center gap-1 text-sm"
                                                    >
                                                        <ExternalLink className="h-3 w-3" />
                                                        View Source
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Hallucinations */}
                                    {validationResult.hallucinations && validationResult.hallucinations.length > 0 && (
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2 text-amber-600">
                                                <AlertTriangle className="h-4 w-4" />
                                                <span className="text-sm font-medium">Potential Issues ({validationResult.hallucinations.length})</span>
                                            </div>
                                            <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                                                {validationResult.hallucinations.map((h: string, i: number) => (
                                                    <li key={i}>{h}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Test Case (Lab only) */}
                                    {validationResult.testCase && (
                                        <div className="p-3 bg-muted rounded-lg space-y-2">
                                            <div className="text-sm font-medium">Test Case Simulation</div>
                                            <div className="grid grid-cols-2 gap-2 text-sm">
                                                <div><strong>Input:</strong> {validationResult.testCase.input}</div>
                                                <div><strong>Expected:</strong> {validationResult.testCase.expectedOutput}</div>
                                                <div><strong>Predicted:</strong> {validationResult.testCase.predictedOutput}</div>
                                                <div className="flex items-center gap-1">
                                                    <strong>Result:</strong>
                                                    {validationResult.testCase.passed ? (
                                                        <Badge className="bg-green-100 text-green-700">Passed</Badge>
                                                    ) : (
                                                        <Badge className="bg-red-100 text-red-700">Failed</Badge>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Feedback */}
                                    <div className="pt-2 border-t">
                                        <div className="text-sm font-medium mb-1">Feedback</div>
                                        <p className="text-sm text-muted-foreground">{validationResult.feedback}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <div className="bg-card border rounded-xl p-6 md:p-10 shadow-sm min-h-[200px]">
                            {/* Loading Indicator inside the card if starting but no text yet */}
                            {isLoading && !completion && (
                                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                                    <p className="text-muted-foreground animate-pulse">Generating content...</p>
                                </div>
                            )}

                            <div className="prose dark:prose-invert max-w-none">
                                <MarkdownRenderer>{completion}</MarkdownRenderer>
                            </div>
                        </div>
                    </div>
                )}

                {!isLoading && !completion && !error && (
                    <div className="text-center py-20 border-2 border-dashed border-border/50 rounded-xl bg-muted/20">
                        <div className="text-muted-foreground">
                            Ready to generate. Enter a topic above to start.
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
