/**
 * Multi-Provider Music Generation System
 * Supports Suno, AudioCraft, and Eachlabs with intelligent fallback
 */

export interface GenerationOptions {
  prompt: string;
  duration?: number; // seconds
  genre?: string;
  style?: string;
  lyrics?: string;
  customMode?: boolean;
  temperature?: number;
  // Provider-specific options
  [key: string]: any;
}

export interface AudioResult {
  success: boolean;
  audioUrl?: string;
  audioBuffer?: Buffer;
  fileKey?: string;
  metadata?: {
    duration?: number;
    format?: string;
    sampleRate?: number;
    bitrate?: number;
    title?: string;
    lyrics?: string;
  };
  provider: string;
  cost?: number;
  generationTime?: number;
  error?: string;
  jobId?: string; // For async generation
  status?: 'completed' | 'processing' | 'failed';
}

export interface ProviderHealth {
  available: boolean;
  responseTime?: number;
  lastChecked: Date;
  errorRate?: number;
  queueLength?: number;
}

export interface QualityScore {
  overall: number; // 0-100
  audioQuality: number;
  coherence: number;
  creativity: number;
  vocalsQuality?: number;
}

export abstract class MusicProvider {
  abstract name: string;
  abstract priority: number; // Lower = higher priority
  abstract estimatedCost: number; // Cost per generation in USD

  /**
   * Generate music from prompt
   */
  abstract generate(options: GenerationOptions): Promise<AudioResult>;

  /**
   * Check if provider is available
   */
  abstract isAvailable(): Promise<boolean>;

  /**
   * Get provider health status
   */
  abstract getHealth(): Promise<ProviderHealth>;

  /**
   * Get quality score for this provider
   */
  abstract getQualityScore(): QualityScore;

  /**
   * Poll job status for async generation
   */
  async pollJob(jobId: string): Promise<AudioResult> {
    throw new Error('Async generation not supported by this provider');
  }

  /**
   * Extend audio (continue generation)
   */
  async extend(audioUrl: string, options: GenerationOptions): Promise<AudioResult> {
    throw new Error('Audio extension not supported by this provider');
  }

  /**
   * Separate stems (vocals, drums, bass, other)
   */
  async separateStems(audioUrl: string): Promise<{
    vocals?: string;
    drums?: string;
    bass?: string;
    other?: string;
  }> {
    throw new Error('Stem separation not supported by this provider');
  }

  /**
   * Get provider capabilities
   */
  getCapabilities(): {
    customLyrics: boolean;
    customStyle: boolean;
    extend: boolean;
    stems: boolean;
    maxDuration: number;
    supportsVocals: boolean;
  } {
    return {
      customLyrics: false,
      customStyle: false,
      extend: false,
      stems: false,
      maxDuration: 30,
      supportsVocals: false,
    };
  }
}

/**
 * Intelligent Music Generation Orchestrator
 * Selects best provider based on requirements and availability
 */
export class MusicGenerationOrchestrator {
  private providers: MusicProvider[] = [];
  private healthCache: Map<string, ProviderHealth> = new Map();
  private healthCheckInterval = 60000; // 1 minute

  constructor(providers: MusicProvider[]) {
    this.providers = providers.sort((a, b) => a.priority - b.priority);
    this.startHealthChecks();
  }

  /**
   * Generate music with automatic provider selection
   */
  async generate(options: GenerationOptions): Promise<AudioResult> {
    const errors: Array<{ provider: string; error: string }> = [];

    for (const provider of this.providers) {
      try {
        // Check if provider is available
        const health = await this.getProviderHealth(provider);
        if (!health.available) {
          console.log(`[Orchestrator] Provider ${provider.name} is unavailable, skipping`);
          continue;
        }

        // Check if provider supports required features
        if (options.customMode && !provider.getCapabilities().customLyrics) {
          console.log(`[Orchestrator] Provider ${provider.name} doesn't support custom mode, skipping`);
          continue;
        }

        console.log(`[Orchestrator] Attempting generation with ${provider.name}`);
        const startTime = Date.now();

        const result = await provider.generate(options);
        
        if (result.success) {
          result.generationTime = Date.now() - startTime;
          result.cost = provider.estimatedCost;
          console.log(`[Orchestrator] Successfully generated with ${provider.name} in ${result.generationTime}ms`);
          return result;
        } else {
          errors.push({ provider: provider.name, error: result.error || 'Unknown error' });
        }
      } catch (error: any) {
        console.error(`[Orchestrator] Error with provider ${provider.name}:`, error);
        errors.push({ provider: provider.name, error: error.message });
        continue;
      }
    }

    // All providers failed
    return {
      success: false,
      provider: 'none',
      error: `All providers failed: ${JSON.stringify(errors)}`,
    };
  }

  /**
   * Generate with specific provider
   */
  async generateWithProvider(
    providerName: string,
    options: GenerationOptions
  ): Promise<AudioResult> {
    const provider = this.providers.find((p) => p.name === providerName);
    if (!provider) {
      return {
        success: false,
        provider: providerName,
        error: `Provider ${providerName} not found`,
      };
    }

    return provider.generate(options);
  }

  /**
   * Get provider health with caching
   */
  private async getProviderHealth(provider: MusicProvider): Promise<ProviderHealth> {
    const cached = this.healthCache.get(provider.name);
    if (cached && Date.now() - cached.lastChecked.getTime() < this.healthCheckInterval) {
      return cached;
    }

    const health = await provider.getHealth();
    this.healthCache.set(provider.name, health);
    return health;
  }

  /**
   * Start periodic health checks
   */
  private startHealthChecks() {
    setInterval(async () => {
      for (const provider of this.providers) {
        try {
          await provider.getHealth();
        } catch (error) {
          console.error(`[Orchestrator] Health check failed for ${provider.name}:`, error);
        }
      }
    }, this.healthCheckInterval);
  }

  /**
   * Get all provider statuses
   */
  async getProviderStatuses(): Promise<
    Array<{
      name: string;
      priority: number;
      health: ProviderHealth;
      quality: QualityScore;
      cost: number;
      capabilities: ReturnType<MusicProvider['getCapabilities']>;
    }>
  > {
    const statuses = [];

    for (const provider of this.providers) {
      const health = await this.getProviderHealth(provider);
      statuses.push({
        name: provider.name,
        priority: provider.priority,
        health,
        quality: provider.getQualityScore(),
        cost: provider.estimatedCost,
        capabilities: provider.getCapabilities(),
      });
    }

    return statuses;
  }

  /**
   * Get recommended provider for given options
   */
  async getRecommendedProvider(options: GenerationOptions): Promise<string | null> {
    for (const provider of this.providers) {
      const health = await this.getProviderHealth(provider);
      if (!health.available) continue;

      const capabilities = provider.getCapabilities();
      if (options.customMode && !capabilities.customLyrics) continue;
      if (options.duration && options.duration > capabilities.maxDuration) continue;

      return provider.name;
    }

    return null;
  }
}
