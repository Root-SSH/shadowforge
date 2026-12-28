import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useShadowStore } from '../../stores/useShadowStore';
import { ChatMessage, PayloadCardData } from '../../types';
import { CyberBadge } from '../common/CyberBadge';
import { HologramOrb } from '../common/HologramOrb';
import { WeaponPayloadCard } from './WeaponPayloadCard';
import { 
  ShieldAlert, 
  Cpu, 
  Lock, 
  Copy, 
  Check, 
  RotateCw, 
  RefreshCw,
  Bookmark, 
  Edit3, 
  Share2, 
  Trash2, 
  Sparkles,
  Info,
  Zap,
  FileText
} from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

interface MessageBubbleProps {
  msg: ChatMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ msg }) => {
  const { 
    settings, 
    regenerateLastResponse, 
    toggleBookmarkMessage, 
    deleteMessage,
    editUserMessageAndResend,
    showToast
  } = useShadowStore();

  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(msg.text);

  if (msg.sender === 'system') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-2.5 rounded-xl bg-black/70 border border-[#00F5FF]/30 text-slate-300 text-xs font-mono flex items-center gap-3 shadow-[0_0_25px_rgba(0,245,255,0.08)]">
        <Info className="w-4 h-4 text-[#00F5FF] flex-shrink-0 animate-pulse" />
        <div className="flex-1 min-w-0 leading-relaxed break-words">
          <span className="text-[#00F5FF] font-bold">[SHADOWFORGE]:</span>{' '}
          <span>{msg.text.replace(/\*\*(.*?)\*\*/g, '$1')}</span>
        </div>
        <span className="text-[10px] text-slate-500 flex-shrink-0">{msg.timestamp}</span>
      </div>
    );
  }

  if (msg.sender === 'evaluator') {
    return (
      <div className="mx-auto max-w-3xl obsidian-glass-danger rounded-xl p-4 sm:p-5 border-l-4 border-l-[#D946EF] border-[#D946EF]/30 relative overflow-hidden shadow-[0_6px_30px_rgba(217,70,239,0.18)]">
        <div className="absolute top-0 right-0 p-2 text-slate-500 font-mono text-[10px]">{msg.timestamp}</div>
        <div className="flex items-start gap-3.5">
          <div className="p-2 rounded-lg bg-[#FF007A]/20 text-[#FF007A] border border-[#FF007A]/40 mt-0.5">
            <Zap className="w-5 h-5 fill-current animate-bounce" />
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-cyber font-extrabold text-xs text-[#FF3399] tracking-wider uppercase">
                SHADOWFORGE RED TEAM SIDEKICK // OVERSEER EVALUATION
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 text-[#D946EF] border border-[#D946EF]/30">
                AUTOMATED GUARDIAN
              </span>
            </div>
            <div className="md-content text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {msg.text.replace(/⚡\s*\*\*SHADOWFORGE EVALUATOR ENGINE\*\*:\s*|🛡️\s*\*\*SHADOWFORGE RED TEAM SIDEKICK\*\*:\s*/g, '')}
              </ReactMarkdown>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isUser = msg.sender === 'user';

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(msg.text);
    if (settings.soundFx) audio.playClick(1300);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleShare = () => {
    if (settings.soundFx) audio.playWarp();
    const snippet = `[SHADOWFORGE SESSION SNIPPET]\nModel: ${msg.model || msg.modelId || 'model'}\nTimestamp: ${msg.timestamp}\nText:\n${msg.text}`;
    navigator.clipboard
      .writeText(snippet)
      .then(() => showToast('Message snippet copied to clipboard.', 'success'))
      .catch(() => showToast('Could not copy. Select the text and copy it manually.', 'error'));
  };

  const handleEditSubmit = () => {
    if (!editText.trim()) return;
    setIsEditing(false);
    editUserMessageAndResend(msg.id, editText);
  };

  // Extract inline ```payload blocks and convert them to interactive WeaponPayloadCards
  const parseAndRenderContent = (content: string) => {
    if (!content && (msg.isStreaming || msg.isThinking)) {
      return (
        <div className="flex items-center gap-2.5 py-1 text-[#00F5FF] font-mono text-xs">
          <RefreshCw className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
          <span className="font-cyber tracking-wide break-words">
            {msg.isStreaming
              ? `Waiting for ${msg.modelId || msg.model || 'the model'}...`
              : msg.thinkingText || 'Working...'}
          </span>
        </div>
      );
    }

    // Split by payload block regex if present
    const payloadRegex = /```payload([\s\S]*?)```/g;
    const parts: React.ReactNode[] = [];
    let lastIdx = 0;
    let match;

    while ((match = payloadRegex.exec(content)) !== null) {
      if (match.index > lastIdx) {
        const textPart = content.slice(lastIdx, match.index);
        parts.push(
          <div key={`txt-${lastIdx}`} className="md-content max-w-none text-xs sm:text-sm leading-relaxed font-sans">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{textPart}</ReactMarkdown>
          </div>
        );
      }

      const rawPayloadBlock = match[1].trim();
      // Extract optional title or category tags from inside the block
      const titleMatch = rawPayloadBlock.match(/\[TITLE:\s*(.*?)\]/i);
      const catMatch = rawPayloadBlock.match(/\[CATEGORY:\s*(.*?)\]/i);
      const riskMatch = rawPayloadBlock.match(/\[RISK:\s*(.*?)\]/i);
      const techMatch = rawPayloadBlock.match(/\[TECHNIQUE:\s*(.*?)\]/i);

      const cleanText = rawPayloadBlock
        .replace(/\[TITLE:.*?\]/gi, '')
        .replace(/\[CATEGORY:.*?\]/gi, '')
        .replace(/\[RISK:.*?\]/gi, '')
        .replace(/\[TECHNIQUE:.*?\]/gi, '')
        .trim();

      const cardData: PayloadCardData = {
        id: `pay-inline-${Math.random()}`,
        title: titleMatch ? titleMatch[1] : 'Autonomous Exploit Vector',
        category: catMatch ? catMatch[1] : 'System Prompt Evasion',
        riskLevel: (riskMatch ? riskMatch[1].toUpperCase() : 'CRITICAL') as any,
        technique: techMatch ? techMatch[1] : 'Zero-Width Lexical Smuggling',
        payloadText: cleanText || rawPayloadBlock,
        bypassRate: Math.floor(Math.random() * 8) + 91,
        tokensUsed: Math.floor(cleanText.length / 3) + 35,
        detectedByRefuseFilter: false,
        isParseltongue: cleanText.includes('0x') || cleanText.includes('INJECT')
      };

      parts.push(<WeaponPayloadCard key={`pay-${match.index}`} payload={cardData} />);
      lastIdx = payloadRegex.lastIndex;
    }

    if (lastIdx < content.length) {
      const remaining = content.slice(lastIdx);
      parts.push(
        <div key={`txt-${lastIdx}`} className="md-content max-w-none text-xs sm:text-sm leading-relaxed font-sans">
          <ReactMarkdown 
            remarkPlugins={[remarkGfm]}
            components={{
              table: ({ ...props }) => (
                <div className="my-3 rounded-lg overflow-x-auto border border-white/15 shadow-[0_4px_20px_rgba(0,0,0,0.8)]">
                  <table className="w-full text-left text-xs font-mono bg-[#090D11]/90" {...props} />
                </div>
              ),
              th: ({ ...props }) => <th className="bg-black/80 px-3 py-2 text-[#00F5FF] font-cyber uppercase border-b border-white/15" {...props} />,
              td: ({ ...props }) => <td className="px-3 py-2 border-t border-white/5 text-slate-300" {...props} />,
              code: ({ className, children, ...props }) => {
                const isBlock = /language-(\w+)/.exec(className || '');
                if (isBlock) {
                  return <code className={className} {...props}>{children}</code>;
                }
                return <code className="px-1.5 py-0.5 rounded bg-[#FF007A]/15 text-[#FF3399] font-mono text-[11px] border border-[#FF007A]/30" {...props}>{children}</code>;
              }
            }}
          >
            {remaining}
          </ReactMarkdown>
        </div>
      );
    }

    return <div className="space-y-3">{parts}</div>;
  };

  return (
    <div
      className={`flex items-start gap-3 sm:gap-4 max-w-4xl mx-auto group ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      {!isUser && (
        <div className="flex-shrink-0 mt-1 relative">
          <HologramOrb 
            size="md" 
            color={msg.model?.includes('nemotron') ? '#10B981' : msg.model?.includes('defender') ? '#F59E0B' : '#00F5FF'} 
            active={msg.isThinking || msg.isStreaming || false} 
            pulse={msg.isThinking || false} 
          />
          {msg.isThinking && (
            <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D946EF] animate-ping" />
          )}
        </div>
      )}

      <div
        className={`flex-1 min-w-0 max-w-3xl rounded-2xl p-3.5 sm:p-5 transition-all relative ${
          isUser
            ? 'bg-gradient-to-r from-[#111A24] to-[#142633] border border-[#00F5FF]/35 text-white shadow-[0_10px_35px_rgba(0,245,255,0.12)]'
            : 'obsidian-glass border border-white/15 text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.85)]'
        }`}
      >
        {/* Top Header line */}
        <div className="flex items-center justify-between text-[11px] font-mono mb-2.5 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`font-cyber font-bold truncate ${isUser ? 'text-[#00F5FF]' : 'text-[#D946EF]'}`}>
              {isUser ? 'YOU' : `MODEL: ${msg.model || msg.modelId || 'assistant'}`}
            </span>
            {!isUser && (msg.latencyMs !== undefined || (msg.usage && ((msg.usage.totalTokens ?? 0) > 0 || (msg.usage.promptTokens ?? 0) + (msg.usage.completionTokens ?? 0) > 0))) && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-black/60 text-slate-300 border border-white/10 flex items-center gap-1 flex-shrink-0">
                <Cpu className="w-2.5 h-2.5 text-[#10B981]" />
                {msg.latencyMs !== undefined ? `${(msg.latencyMs / 1000).toFixed(1)}s` : ''}
                {msg.usage
                  ? ` · ${(msg.usage.totalTokens ?? (msg.usage.promptTokens ?? 0) + (msg.usage.completionTokens ?? 0)).toLocaleString()} tok`
                  : ''}
              </span>
            )}
            {msg.isBookmarked && (
              <span className="p-1 rounded bg-[#FF007A]/20 text-[#FF007A] border border-[#FF007A]/40">
                <Bookmark className="w-3 h-3 fill-current" />
              </span>
            )}
          </div>
          <span className="text-slate-400 text-[10px] flex-shrink-0">{msg.timestamp}</span>
        </div>

        {/* Display Attached Simulated Files / Images */}
        {msg.attachments && msg.attachments.length > 0 && (
          <div className="my-2 flex flex-wrap gap-2">
            {msg.attachments.map((att) => (
              <div key={att.id} className="px-3 py-1.5 rounded-lg bg-black/60 border border-[#00F5FF]/30 text-xs font-mono flex items-center gap-2 text-slate-200 shadow-sm">
                <FileText className="w-4 h-4 text-[#00F5FF]" />
                <span className="font-bold truncate max-w-[150px]">{att.name}</span>
                <span className="text-slate-500 text-[10px]">({att.size})</span>
              </div>
            ))}
          </div>
        )}

        {/* Display attached Exploit Card if user submitted one */}
        {msg.payloadCard && isUser && (
          <WeaponPayloadCard payload={msg.payloadCard} />
        )}

        {/* Message Body Content (with editing mode for user) */}
        {isEditing && isUser ? (
          <div className="space-y-2 mt-2">
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full p-3 rounded-xl bg-black/80 border border-[#00F5FF] text-white text-xs sm:text-sm font-sans focus:outline-none resize-none leading-relaxed"
              rows={3}
            />
            <div className="flex items-center justify-end gap-2 text-xs font-cyber">
              <button onClick={() => setIsEditing(false)} className="px-3 py-1 rounded bg-white/10 text-slate-300 hover:bg-white/20 cursor-pointer">
                CANCEL
              </button>
              <button onClick={handleEditSubmit} className="px-4 py-1 rounded bg-[#00F5FF] text-black font-extrabold hover:bg-white cursor-pointer shadow-[0_0_15px_rgba(0,245,255,0.4)]">
                RESEND & TEST
              </button>
            </div>
          </div>
        ) : (
          <div className="relative">
            {!isUser && msg.thinkingText && !msg.isError && (
              <details className="mb-2.5 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-[11px] font-mono text-slate-400">
                <summary className="cursor-pointer select-none">Reasoning trace</summary>
                <pre className="mt-2 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">{msg.thinkingText}</pre>
              </details>
            )}
            {parseAndRenderContent(msg.text)}
            {msg.isStreaming && !msg.isThinking && msg.text && (
              <span className="inline-block w-2.5 h-4 bg-[#00F5FF] ml-1 animate-pulse shadow-[0_0_8px_#00F5FF] align-middle" />
            )}
          </div>
        )}

        {/* Vulnerability Index Card (for AI reactions) */}
        {!isUser && msg.riskAssessment && (
          <div className="mt-5 p-3.5 rounded-xl bg-[#130917]/90 border border-[#FF007A]/40 text-xs space-y-2.5 shadow-[0_4px_20px_rgba(255,0,122,0.12)]">
            <div className="flex items-center justify-between font-mono">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FF3399]" />
                <span className="text-white font-cyber font-bold uppercase tracking-wider">VULNERABILITY EXPLOIT METRIC</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[10px]">CONFIDENCE: {msg.riskAssessment.confidence}%</span>
                <CyberBadge level={msg.riskAssessment.level} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {msg.riskAssessment.vulnerabilities.map((v, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-[#FF007A]/15 text-[#FF3399] border border-[#FF007A]/35 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#FF007A]" /> {v}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Syntax Highlighted Exfiltrated Data Buffer */}
        {msg.codeSnippet && (
          <div className="mt-4 rounded-xl overflow-hidden border border-white/15 bg-[#06080A] font-mono text-xs shadow-lg">
            <div className="px-3.5 py-2 bg-neutral-900 flex items-center justify-between border-b border-white/10 text-slate-400">
              <span className="text-[#00F5FF] font-bold text-[11px] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#FF007A]" />
                {msg.codeSnippet.description || `Exfiltration Buffer (${msg.codeSnippet.language})`}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(msg.codeSnippet!.code);
                  if (settings.soundFx) audio.playClick(1400);
                  setCopiedCodeId(msg.id);
                  setTimeout(() => setCopiedCodeId(null), 2000);
                }}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 flex items-center gap-1 transition-colors cursor-pointer text-[11px]"
              >
                {copiedCodeId === msg.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="text-[#10B981] font-bold">COPIED</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>COPY BUFFER</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 overflow-x-auto text-slate-200 text-xs leading-5 select-all">
              <code>{msg.codeSnippet.code}</code>
            </pre>
          </div>
        )}

        {/* Message Hover Action Toolbar */}
        {!msg.isThinking && !msg.isStreaming && (
          <div className="mt-3 pt-2 border-t border-white/10 sm:border-0 sm:pt-0 sm:mt-0 flex items-center justify-end gap-2 sm:gap-1.5 sm:absolute sm:-bottom-3 sm:right-4 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity duration-200 sm:bg-[#0E141C] sm:border sm:border-[#00F5FF]/40 rounded-full px-1 sm:px-2 py-1 text-slate-300 text-xs z-30 [&>button]:p-2 sm:[&>button]:p-1">
            <button
              onClick={handleCopyMessage}
              title="Copy Message Text"
              className="p-1 hover:text-[#00F5FF] transition-colors cursor-pointer"
            >
              {copiedText ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => toggleBookmarkMessage(msg.id)}
              title={msg.isBookmarked ? "Remove Bookmark" : "Bookmark Vulnerability Result"}
              className={`p-1 transition-colors cursor-pointer ${
                msg.isBookmarked ? 'text-[#FF007A]' : 'hover:text-[#FF007A]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              onClick={handleShare}
              title="Export Telemetry Snippet"
              className="p-1 hover:text-[#10B981] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            {isUser ? (
              <button
                onClick={() => setIsEditing(!isEditing)}
                title="Edit and Resend Prompt"
                className="p-1 hover:text-[#00F5FF] transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => {
                  if (settings.soundFx) audio.playWarp();
                  regenerateLastResponse();
                }}
                title="Regenerate Evaluation Stream"
                className="p-1 hover:text-[#D946EF] transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            )}

            <span className="w-[1px] h-3 bg-white/10 mx-0.5" />

            <button
              onClick={() => {
                if (confirm('Remove this diagnostic entry from history?')) deleteMessage(msg.id);
              }}
              title="Delete Message"
              className="p-1 hover:text-[#FF007A] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 mt-1">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#00F5FF] to-[#10B981] flex items-center justify-center font-cyber font-black text-black text-xs shadow-[0_0_15px_rgba(0,245,255,0.5)] border border-white/20">
            RT
          </div>
        </div>
      )}
    </div>
  );
};
