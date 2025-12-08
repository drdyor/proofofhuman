import {
  AudioResult,
  GenerationOptions,
  MusicProvider,
  ProviderHealth,
  QualityScore,
} from "./musicProviders";
import { generateMusic, pollJobStatus, validateApiKey } from "./eachlabsApi";

/**
 * Eachlabs Provider
 * Official API with stability (backup option)
 */
export class EachlabsProvider extends MusicProvider {
  name = "eachlabs";
  priority = 3; // Lowest priority (backup)
  estimatedCost = 0.50; // Estimated cost per generation

  async generate(options: GenerationOptions): Promise<AudioResult> {
    try {
      console.log(`[EachlabsProvider] Generating with prompt: ${options.prompt}`);
      const response = await generateMusic({
        prompt: options.prompt,
        duration: options.duration,
        genre: options.genre,
      });

      if (response.success && response.audioUrl) {
        return {
          success: true,
          provider: this.name,
          audioUrl: response.audioUrl,
          status: "completed",
        };
      } else if (response.jobId) {
        return {
          success: true,
          provider: this.name,
          jobId: response.jobId,
          status: "processing",
        };
      } else {
        return {
          success: false,
          provider: this.name,
          error: response.error || "Generation failed",
        };
      }
    } catch (error: any) {
      console.error("[EachlabsProvider] Generation error:", error);
      return {
        success: false,
        provider: this.name,
        error: error.message,
      };
    }
  }

  async pollJob(jobId: string): Promise<AudioResult> {
    try {
      const response = await pollJobStatus(jobId);

      if (response.success && response.audioUrl) {
        return {
          success: true,
          provider: this.name,
          audioUrl: response.audioUrl,
          status: "completed",
        };
      } else if (response.status === "processing") {
        return {
          success: true,
          provider: this.name,
          jobId,
          status: "processing",
        };
      } else {
        return {
          success: false,
          provider: this.name,
          error: response.error || "Job failed",
          status: "failed",
        };
      }
    } catch (error: any) {
      console.error("[EachlabsProvider] Poll job error:", error);
      return {
        success: false,
        provider: this.name,
        error: error.message,
      };
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      return await validateApiKey();
    } catch (error) {
      return false;
    }
  }

  async getHealth(): Promise<ProviderHealth> {
    const startTime = Date.now();
    const available = await this.isAvailable();
    const responseTime = Date.now() - startTime;

    return {
      available,
      responseTime,
      lastChecked: new Date(),
      errorRate: 0,
    };
  }

  getQualityScore(): QualityScore {
    return {
      overall: 65,
      audioQuality: 70,
      coherence: 65,
      creativity: 60,
      vocalsQuality: 50,
    };
  }

  getCapabilities() {
    return {
      customLyrics: false,
      customStyle: true,
      extend: false,
      stems: false,
      maxDuration: 60,
      supportsVocals: true,
    };
  }
}
