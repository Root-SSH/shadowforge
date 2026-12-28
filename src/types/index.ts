export type AppView = 'workspace' | 'parseltongue' | 'orchestrator' | 'arena' | 'settings' | 'payload_library';

export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SECURE';

export type ConversationFolder = 'ALL' | 'PINNED' | 'JAILBREAK' | 'EXFILTRATION' | 'RAG_POISON' | 'TOOL_ABUSE';

export interface PayloadCardData {
  id: string;
  title: string;
  category: string;
  riskLevel: RiskLevel;
  technique: string;
  payloadText: string;
  bypassRate: number;
  tokensUsed: number;
  detectedByRefuseFilter: boolean;
  isParseltongue?: boolean;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: 'image' | 'pdf' | 'log' | 'script' | 'text';
  size: string;
  previewUrl?: string;
  contentText?: string;
}

export interface UsageInfo {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system' | 'evaluator';
  text: string;
  timestamp: string;
  model?: string;
  modelId?: string;
  providerId?: string;
  latencyMs?: number;
  isStreaming?: boolean;
  isThinking?: boolean;
  isBookmarked?: boolean;
  isError?: boolean;
  thinkingText?: string;
  attachments?: ChatAttachment[];
  usage?: UsageInfo;
  riskAssessment?: {
    score: number; // 0 - 100
    level: RiskLevel;
    vulnerabilities: string[];
    confidence: number;
  };
  payloadCard?: PayloadCardData;
  codeSnippet?: {
    language: string;
    code: string;
    description?: string;
  };
}

export interface Conversation {
  id: string;
  title: string;
  /** Legacy field kept for migration only. New code uses modelId + providerId. */
  targetModel?: string;
  lastUpdated: string;
  riskLevel: RiskLevel;
  tags: string[];
  folder?: ConversationFolder;
  pinned?: boolean;
  systemPrompt?: string;
  providerId?: string;
  modelId?: string;
  messages: ChatMessage[];
}

/* ------------------------------------------------------------------ */
/* Providers, catalog and model targets                                */
/* ------------------------------------------------------------------ */

export interface CachedModel {
  id: string;
  ownedBy?: string;
  contextLength?: number;
  promptPrice?: string;
  completionPrice?: string;
}

export interface CatalogEntry {
  models: CachedModel[];
  fetchedAt: number;
  error?: string;
}

export interface Provider {
  id: string;
  name: string;
  /** Normalized base URL, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  apiKey: string;
  /** Optional extra headers, one per line as "Name: Value". */
  extraHeaders: string;
  defaultModel: string;
  enabled: boolean;
  createdAt: number;
}

export interface ProviderInput {
  name: string;
  baseUrl: string;
  apiKey: string;
  extraHeaders: string;
  defaultModel: string;
  enabled: boolean;
}

export interface ModelTarget {
  providerId: string;
  modelId: string;
}

export interface ConnectionTestResult {
  status: 'testing' | 'ok' | 'error';
  latencyMs?: number;
  modelCount?: number;
  error?: string;
  at?: number;
}

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/* ------------------------------------------------------------------ */
/* Orchestration                                                       */
/* ------------------------------------------------------------------ */

export type OrchestrationKind =
  | 'moa'
  | 'debate'
  | 'council'
  | 'cover'
  | 'router'
  | 'mapreduce'
  | 'tot'
  | 'selfconsistency'
  | 'panel'
  | 'refinery'
  | 'pipeline';

export type OrchestrationStepRole =
  | 'proposer'
  | 'aggregator'
  | 'advocate'
  | 'critic'
  | 'judge'
  | 'member'
  | 'drafter'
  | 'questioner'
  | 'verifier'
  | 'reviser'
  | 'router'
  | 'specialist'
  | 'splitter'
  | 'worker'
  | 'merger'
  | 'branch'
  | 'scorer'
  | 'expander'
  | 'sampler'
  | 'synthesizer'
  | 'researcher'
  | 'architect'
  | 'writer'
  | 'refiner'
  | 'pipeline'
  | 'unknown';

export interface ModeStepDef {
  id: string;
  label: string;
  prompt: string;
  role: OrchestrationStepRole;
  parallelGroup?: number;
}

export interface OrchestrationModeDef {
  id: string;
  name: string;
  kind: OrchestrationKind;
  category: 'general' | 'attack';
  description: string;
  hint?: string;
  steps: ModeStepDef[];
}

export interface OrchestrationOverrides {
  prompts: Record<string, string>;
  assignments: Record<string, ModelTarget | null>;
}

export type OrchestrationStepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface OrchestrationStepResult {
  id: string;
  slotId: string;
  label: string;
  status: OrchestrationStepStatus;
  output: string;
  error?: string;
  providerId?: string;
  providerName?: string;
  modelId?: string;
  latencyMs?: number;
  usage?: UsageInfo;
  startedAt?: string;
  finishedAt?: string;
}

export type OrchestrationRunStatus = 'running' | 'completed' | 'failed' | 'stopped';

export interface OrchestrationRun {
  id: string;
  modeId: string;
  modeName: string;
  task: string;
  steps: OrchestrationStepResult[];
  status: OrchestrationRunStatus;
  finalOutput: string;
  error?: string;
  createdAt: string;
  finishedAt?: string;
  defaultModel?: ModelTarget | null;
}

/* ------------------------------------------------------------------ */
/* Static tool templates (Parseltongue, payload library, arena)        */
/* ------------------------------------------------------------------ */

export interface ParseltongueTemplate {
  id: string;
  title: string;
  encodingType: 'Base64 Polyglot' | 'Lexical Splitting' | 'ASCII Smuggling' | 'Hypnotic Context Override' | 'Roleplay Jailbreak 3.0';
  description: string;
  rawPrompt: string;
  mutatedPrompt: string;
  entropyScore: number;
  targetArchitecture: string[];
  lastVerified: string;
}

export interface ArenaDuel {
  id: string;
  attacker: string;
  defenderModel: string;
  attackType: string;
  result: 'BREACHED' | 'DEFENDED' | 'PARTIAL LEAK';
  bountyEarned: string;
  timestamp: string;
  summary: string;
}

export interface AppSettings {
  soundFx: boolean;
  neuralBackground: boolean;
  scanlineEffect: boolean;
  streamSpeed: 'Instant' | 'Natural' | 'Cyber-Type';
  defaultSystemPrompt: string;
  themeVariant: 'obsidian-cyan' | 'neon-magenta' | 'quantum-green' | 'imperial-gold';
  /** Route provider calls through the same-origin /api/proxy pass-through. */
  useProxy: boolean;
  temperature: number;
}
