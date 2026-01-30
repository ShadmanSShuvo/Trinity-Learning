'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useRef, useEffect, useState } from 'react';
import { Send, Bot, User, Loader2, Search, BookOpen, FileText, Sparkles, MessageSquare, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export default function ChatPage() {
    const { messages, sendMessage, status, setMessages, error } = useChat({
        transport: new DefaultChatTransport({
            api: '/api/chat',
        }),
        onError: (err) => {
            console.error('Chat error:', err);
        },
    });
    
    const [input, setInput] = useState('');
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const isLoading = status === 'submitted' || status === 'streaming';

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    // Quick action categories
    const quickActions = [
        { icon: Search, label: 'Search', prompt: 'Search for information about ', color: 'text-emerald-600' },
        { icon: BookOpen, label: 'Explain', prompt: 'Explain the concept of ', color: 'text-blue-600' },
        { icon: FileText, label: 'Summarize', prompt: 'Summarize the document titled ', color: 'text-orange-600' },
        { icon: Sparkles, label: 'Generate', prompt: 'Generate study notes about ', color: 'text-purple-600' },
    ];

    const suggestions = [
        "What course materials do you have?",
        "Explain the key concepts from lecture 1",
        "Generate a lab exercise on sorting algorithms",
        "Summarize the introduction PDF",
    ];

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim()) {
            sendMessage({ text: input });
            setInput('');
        }
    };

    const handleQuickAction = (prompt: string) => {
        setInput(prompt);
        inputRef.current?.focus();
    };

    const handleSuggestion = (suggestion: string) => {
        sendMessage({ text: suggestion });
    };

    const handleClearChat = () => {
        setMessages([]);
    };

    // Helper to extract text content from message parts
    const getMessageText = (message: typeof messages[0]): string => {
        if ('parts' in message && Array.isArray(message.parts)) {
            return message.parts
                .filter((part: any) => part.type === 'text')
                .map((part: any) => part.text)
                .join('');
        }
        if ('content' in message && typeof message.content === 'string') {
            return message.content;
        }
        return '';
    };

    // Helper to detect tool usage indicators in message
    const getToolIndicator = (text: string): string | null => {
        if (text.includes('**Available Course Materials')) return '📚 Listed Materials';
        if (text.includes('**Summary:') || text.includes('**Summary of')) return '📄 Document Summary';
        if (text.includes('**Generated Theory Material') || text.includes('**Generated Lab Material')) return '✨ Generated Content';
        if (text.includes('[Source:')) return '🔍 Search Results';
        return null;
    };

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto p-4">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent flex items-center gap-2">
                        <MessageSquare className="w-6 h-6 text-indigo-600" />
                        Academic Assistant
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Search, summarize, explain, and generate learning materials
                    </p>
                </div>
                <div className="flex gap-2">
                    {messages.length > 0 && (
                        <Button variant="outline" size="sm" onClick={handleClearChat}>
                            <RotateCcw className="w-4 h-4 mr-1" />
                            New Chat
                        </Button>
                    )}
                    <Link href="/materials">
                        <Button variant="outline" size="sm">
                            <BookOpen className="w-4 h-4 mr-1" />
                            Materials
                        </Button>
                    </Link>
                </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="mb-3 flex gap-2 overflow-x-auto pb-2">
                {quickActions.map((action) => (
                    <Button
                        key={action.label}
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickAction(action.prompt)}
                        className="shrink-0"
                    >
                        <action.icon className={`w-4 h-4 mr-1 ${action.color}`} />
                        {action.label}
                    </Button>
                ))}
            </div>

            {/* Chat Container */}
            <div className="flex-1 overflow-hidden rounded-xl border bg-background/50 backdrop-blur-sm shadow-lg relative">
                <ScrollArea className="h-full p-4">
                    <div className="space-y-6 pb-4">
                        {messages.length === 0 && (
                            <div className="text-center text-muted-foreground mt-16 space-y-6">
                                <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
                                    <Bot className="w-10 h-10 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-semibold text-foreground">Hi! I'm Trinity</h3>
                                    <p className="max-w-lg mx-auto mt-2">
                                        Your AI academic assistant. I can search through your course materials, 
                                        summarize documents, explain concepts, and generate study materials.
                                    </p>
                                </div>

                                {/* Capability Cards */}
                                <div className="grid grid-cols-2 gap-3 max-w-xl mx-auto mt-6">
                                    <Card className="p-3 text-left hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => handleSuggestion("What course materials do you have?")}>
                                        <div className="flex items-center gap-2 text-sm font-medium">
                                            <FileText className="w-4 h-4 text-blue-500" />
                                            Browse Materials
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">See all uploaded content</p>
                                    </Card>
                                    <Card className="p-3 text-left hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => handleQuickAction("Search for information about ")}>
                                        <div className="flex items-center gap-2 text-sm font-medium">
                                            <Search className="w-4 h-4 text-emerald-500" />
                                            Search Content
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">Find specific information</p>
                                    </Card>
                                    <Card className="p-3 text-left hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => handleQuickAction("Explain the concept of ")}>
                                        <div className="flex items-center gap-2 text-sm font-medium">
                                            <BookOpen className="w-4 h-4 text-orange-500" />
                                            Get Explanations
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">Understand concepts</p>
                                    </Card>
                                    <Card className="p-3 text-left hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => handleQuickAction("Generate study notes about ")}>
                                        <div className="flex items-center gap-2 text-sm font-medium">
                                            <Sparkles className="w-4 h-4 text-purple-500" />
                                            Generate Materials
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">Create notes or exercises</p>
                                    </Card>
                                </div>

                                {/* Suggestions */}
                                <div className="pt-4">
                                    <p className="text-xs text-muted-foreground mb-3">Try asking:</p>
                                    <div className="flex flex-wrap justify-center gap-2">
                                        {suggestions.map((suggestion) => (
                                            <button
                                                key={suggestion}
                                                onClick={() => handleSuggestion(suggestion)}
                                                className="px-3 py-1.5 text-sm bg-muted hover:bg-muted/80 rounded-full transition-colors"
                                            >
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {messages.map((m) => {
                            const text = getMessageText(m);
                            const toolIndicator = m.role === 'assistant' ? getToolIndicator(text) : null;
                            
                            return (
                                <div
                                    key={m.id}
                                    className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    {m.role !== 'user' && (
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0 shadow-md">
                                            <Bot className="w-4 h-4 text-white" />
                                        </div>
                                    )}

                                    <div className="max-w-[80%] space-y-1">
                                        {/* Tool indicator badge */}
                                        {toolIndicator && (
                                            <Badge variant="secondary" className="text-xs">
                                                {toolIndicator}
                                            </Badge>
                                        )}
                                        
                                        <Card
                                            className={`p-4 shadow-sm ${m.role === 'user'
                                                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-0'
                                                    : 'bg-card'
                                                }`}
                                        >
                                            <div className={`prose dark:prose-invert prose-sm max-w-none ${m.role === 'user' ? 'text-white prose-headings:text-white prose-p:text-white prose-strong:text-white' : ''
                                                }`}>
                                                {m.role === 'assistant' && text ? (
                                                    <MarkdownRenderer content={text} />
                                                ) : (
                                                    <p className="whitespace-pre-wrap m-0">{text}</p>
                                                )}
                                            </div>
                                        </Card>
                                    </div>

                                    {m.role === 'user' && (
                                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                                            <User className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Loading indicator */}
                        {isLoading && (
                            <div className="flex gap-3 justify-start">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0 shadow-md animate-pulse">
                                    <Bot className="w-4 h-4 text-white" />
                                </div>
                                <Card className="p-4 bg-card">
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span className="text-sm">
                                            {status === 'submitted' ? 'Processing your request...' : 'Generating response...'}
                                        </span>
                                    </div>
                                </Card>
                            </div>
                        )}

                        {/* Error indicator */}
                        {error && (
                            <div className="flex gap-3 justify-start">
                                <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center shrink-0 shadow-md">
                                    <Bot className="w-4 h-4 text-white" />
                                </div>
                                <Card className="p-4 bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800">
                                    <div className="text-red-600 dark:text-red-400">
                                        <p className="font-medium text-sm">Error occurred</p>
                                        <p className="text-xs mt-1">
                                            {error.message?.includes('quota') || error.message?.includes('429') || error.message?.includes('rate')
                                                ? 'AI service rate limit reached. Please wait a minute and try again.'
                                                : error.message || 'Something went wrong. Please try again.'}
                                        </p>
                                        {(error.message?.includes('quota') || error.message?.includes('429')) && (
                                            <Button 
                                                variant="outline" 
                                                size="sm" 
                                                className="mt-2 text-xs"
                                                onClick={() => window.location.reload()}
                                            >
                                                <RotateCcw className="w-3 h-3 mr-1" /> Refresh & Try Again
                                            </Button>
                                        )}
                                    </div>
                                </Card>
                            </div>
                        )}

                        <div ref={scrollRef} />
                    </div>
                </ScrollArea>
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
                <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about course materials, request explanations, or generate content..."
                    className="flex-1 bg-background/80 backdrop-blur-sm"
                    disabled={isLoading}
                />
                <Button
                    type="submit"
                    disabled={isLoading || !input.trim()}
                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                >
                    {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Send className="w-4 h-4" />
                    )}
                    <span className="sr-only">Send</span>
                </Button>
            </form>

            {/* Footer hint */}
            <p className="text-xs text-muted-foreground text-center mt-2">
                Responses are grounded in uploaded course materials when available
            </p>
        </div>
    );
}
