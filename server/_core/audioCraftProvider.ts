import axios from "axios";
import {
  AudioResult,
  GenerationOptions,
  MusicProvider,
  ProviderHealth,
  QualityScore,
} from "./musicProviders";

/**
 * AudioCraft Provider (Meta's MusicGen)
 * Self-hosted open-source music generation
 */
export class AudioCraftProvider extends MusicProvider {
  name = "audiocraft";
  priority = 2; // Second priority (fallback)
  estimatedCost = 0; // Free (self-hosted)

  private apiUrl: string;

  constructor(apiUrl?: string) {
    super();
    this.apiUrl = apiUrl || process.env.AUDIOCRAFT_API_URL || "http://localhost:8000";
  }

  async generate(options: GenerationOptions): Promise<AudioResult> {
    try {
      const payload = {
        prompt: options.prompt,
        duration: Math.min(options.duration || 30, 30), // Max 30s
        temperature: options.temperature || 1.0,
        top_k: 250,
        top_p: 0,
      };

      console.log(`[AudioCraftProvider] Generating with prompt: ${options.prompt}`);
      const response = await axios.post(`${this.apiUrl}/generate`, payload, {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 120000, // 2 minute timeout
      });

      const data = response.data;

      if (data.audio_url || data.audio_base64) {
        return {
          success: true,
          provider: this.name,
          audioUrl: data.audio_url,
          audioBuffer: data.audio_base64
            ? Buffer.from(data.audio_base64, "base64")
            : undefined,
          metadata: {
            duration: options.duration || 30,
            format: "wav",
            sampleRate: 32000,
          },
          status: "completed",
        };
      }

      return {
        success: false,
        provider: this.name,
        error: "No audio returned from AudioCraft",
      };
    } catch (error: any) {
      console.error("[AudioCraftProvider] Generation error:", error);
      
      // If AudioCraft server is not running, return helpful error
      if (error.code === "ECONNREFUSED") {
        return {
          success: false,
          provider: this.name,
          error: "AudioCraft server is not running. Please start it with: python audiocraft_server.py",
        };
      }

      return {
        success: false,
        provider: this.name,
        error: error.response?.data?.error || error.message,
      };
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.apiUrl}/health`, {
        timeout: 5000,
      });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  async getHealth(): Promise<ProviderHealth> {
    const startTime = Date.now();
    const available = await this.isAvailable();
    const responseTime = Date.now() - startTime;

    let queueLength = 0;
    if (available) {
      try {
        const response = await axios.get(`${this.apiUrl}/status`, {
          timeout: 5000,
        });
        queueLength = response.data.queue_length || 0;
      } catch (error) {
        // Ignore
      }
    }

    return {
      available,
      responseTime,
      lastChecked: new Date(),
      errorRate: 0,
      queueLength,
    };
  }

  getQualityScore(): QualityScore {
    return {
      overall: 75,
      audioQuality: 80,
      coherence: 75,
      creativity: 70,
      vocalsQuality: 0, // No vocals support
    };
  }

  getCapabilities() {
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
