import axios from "axios";
import {
  AudioResult,
  GenerationOptions,
  MusicProvider,
  ProviderHealth,
  QualityScore,
} from "./musicProviders";

/**
 * Suno API Provider (via gcui-art/suno-api)
 * Highest quality music generation with vocals
 */
export class SunoProvider extends MusicProvider {
  name = "suno";
  priority = 1; // Highest priority
  estimatedCost = 0.10; // ~$0.10 per generation

  private apiUrl: string;
  private cookie?: string;

  constructor(apiUrl?: string, cookie?: string) {
    super();
    this.apiUrl = apiUrl || process.env.SUNO_API_URL || "http://localhost:3000";
    this.cookie = cookie || process.env.SUNO_COOKIE;
  }

  async generate(options: GenerationOptions): Promise<AudioResult> {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      // Override cookie if provided
      if (this.cookie) {
        headers["Cookie"] = this.cookie;
      }

      // Use custom mode if lyrics or style specified
      const endpoint = options.customMode || options.lyrics
        ? "/api/custom_generate"
        : "/api/generate";

      const payload: any = {
        prompt: options.prompt,
        make_instrumental: !options.lyrics, // Instrumental if no lyrics
        wait_audio: true, // Wait for audio to be ready
      };

      if (options.customMode || options.lyrics) {
        payload.tags = options.style || options.genre || "";
        payload.title = options.prompt.slice(0, 80);
        if (options.lyrics) {
          payload.prompt = options.lyrics;
        }
      }

      console.log(`[SunoProvider] Generating with endpoint ${endpoint}`);
      const response = await axios.post(`${this.apiUrl}${endpoint}`, payload, {
        headers,
        timeout: 180000, // 3 minute timeout
      });

      const data = response.data;

      // Handle response format
      if (Array.isArray(data) && data.length > 0) {
        const track = data[0];
        
        // If still processing, return job ID
        if (track.status === "submitted" || track.status === "queued") {
          return {
            success: true,
            provider: this.name,
            jobId: track.id,
            status: "processing",
          };
        }

        // If completed, return audio URL
        if (track.audio_url) {
          return {
            success: true,
            provider: this.name,
            audioUrl: track.audio_url,
            metadata: {
              title: track.title,
              lyrics: track.prompt,
              duration: track.duration,
              format: "mp3",
            },
            status: "completed",
          };
        }
      }

      return {
        success: false,
        provider: this.name,
        error: "Unexpected response format from Suno API",
      };
    } catch (error: any) {
      console.error("[SunoProvider] Generation error:", error);
      return {
        success: false,
        provider: this.name,
        error: error.response?.data?.message || error.message,
      };
    }
  }

  async pollJob(jobId: string): Promise<AudioResult> {
    try {
      const headers: Record<string, string> = {};
      if (this.cookie) {
        headers["Cookie"] = this.cookie;
      }

      const response = await axios.get(`${this.apiUrl}/api/get?ids=${jobId}`, {
        headers,
        timeout: 30000,
      });

      const data = response.data;

      if (Array.isArray(data) && data.length > 0) {
        const track = data[0];

        if (track.status === "complete" && track.audio_url) {
          return {
            success: true,
            provider: this.name,
            audioUrl: track.audio_url,
            metadata: {
              title: track.title,
              lyrics: track.prompt,
              duration: track.duration,
              format: "mp3",
            },
            status: "completed",
          };
        } else if (track.status === "error") {
          return {
            success: false,
            provider: this.name,
            error: track.error_message || "Generation failed",
            status: "failed",
          };
        } else {
          return {
            success: true,
            provider: this.name,
            jobId: track.id,
            status: "processing",
          };
        }
      }

      return {
        success: false,
        provider: this.name,
        error: "Job not found",
      };
    } catch (error: any) {
      console.error("[SunoProvider] Poll job error:", error);
      return {
        success: false,
        provider: this.name,
        error: error.message,
      };
    }
  }

  async extend(audioUrl: string, options: GenerationOptions): Promise<AudioResult> {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (this.cookie) {
        headers["Cookie"] = this.cookie;
      }

      const payload = {
        audio_id: this.extractAudioId(audioUrl),
        prompt: options.prompt,
        continue_at: options.duration || 0,
      };

      const response = await axios.post(`${this.apiUrl}/api/extend_audio`, payload, {
        headers,
        timeout: 180000,
      });

      const data = response.data;

      if (Array.isArray(data) && data.length > 0) {
        const track = data[0];
        return {
          success: true,
          provider: this.name,
          audioUrl: track.audio_url,
          jobId: track.id,
          status: track.status === "complete" ? "completed" : "processing",
        };
      }

      return {
        success: false,
        provider: this.name,
        error: "Failed to extend audio",
      };
    } catch (error: any) {
      console.error("[SunoProvider] Extend audio error:", error);
      return {
        success: false,
        provider: this.name,
        error: error.message,
      };
    }
  }

  async separateStems(audioUrl: string): Promise<{
    vocals?: string;
    drums?: string;
    bass?: string;
    other?: string;
  }> {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (this.cookie) {
        headers["Cookie"] = this.cookie;
      }

      const payload = {
        audio_id: this.extractAudioId(audioUrl),
      };

      const response = await axios.post(`${this.apiUrl}/api/generate_stems`, payload, {
        headers,
        timeout: 180000,
      });

      const data = response.data;

      // Return stem URLs
      return {
        vocals: data.vocals_url,
        drums: data.drums_url,
        bass: data.bass_url,
        other: data.other_url,
      };
    } catch (error: any) {
      console.error("[SunoProvider] Stem separation error:", error);
      throw new Error(`Stem separation failed: ${error.message}`);
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.apiUrl}/api/get_limit`, {
        timeout: 10000,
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

    return {
      available,
      responseTime,
      lastChecked: new Date(),
      errorRate: 0, // TODO: Track error rate
    };
  }

  getQualityScore(): QualityScore {
    return {
      overall: 95,
      audioQuality: 95,
      coherence: 95,
      creativity: 90,
      vocalsQuality: 95,
    };
  }

  getCapabilities() {
    return {
      customLyrics: true,
      customStyle: true,
      extend: true,
      stems: true,
      maxDuration: 240, // 4 minutes
      supportsVocals: true,
    };
  }

  private extractAudioId(audioUrl: string): string {
    // Extract audio ID from Suno URL
    const match = audioUrl.match(/\/([a-f0-9-]+)\.mp3/);
    return match ? match[1] : audioUrl;
  }
}
