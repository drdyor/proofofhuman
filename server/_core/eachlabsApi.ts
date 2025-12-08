import axios from "axios";

/**
 * Eachlabs API Integration for Text-to-Song Generation
 * https://api.eachlabs.ai/v1/prediction
 */

const EACHLABS_API_URL = "https://api.eachlabs.ai/v1/prediction";
const API_KEY = process.env.EACHLABS_API_KEY;

export interface MusicGenerationRequest {
  prompt: string;
  duration?: number; // Optional: duration in seconds
  genre?: string; // Optional: music genre
}

export interface MusicGenerationResponse {
  success: boolean;
  audioUrl?: string;
  error?: string;
  jobId?: string;
  status?: string;
}

/**
 * Generate music from text prompt using Eachlabs API
 */
export async function generateMusic(
  request: MusicGenerationRequest
): Promise<MusicGenerationResponse> {
  if (!API_KEY) {
    throw new Error("EACHLABS_API_KEY is not configured");
  }

  try {
    const response = await axios.post(
      EACHLABS_API_URL,
      {
        model: "text-to-song",
        version: "0.0.1",
        input: {
          prompt: request.prompt,
          // Add optional parameters if supported by API
          ...(request.duration && { duration: request.duration }),
          ...(request.genre && { genre: request.genre }),
        },
      },
      {
        headers: {
          "X-API-KEY": API_KEY,
          "Content-Type": "application/json",
        },
        timeout: 120000, // 2 minute timeout for generation
      }
    );

    // Handle response format
    const data = response.data;

    // Check if generation was successful
    if (data.output && data.output.audio_url) {
      return {
        success: true,
        audioUrl: data.output.audio_url,
        status: "completed",
      };
    } else if (data.id) {
      // Job submitted, may need polling
      return {
        success: true,
        jobId: data.id,
        status: "processing",
      };
    } else {
      return {
        success: false,
        error: "Unexpected API response format",
      };
    }
  } catch (error: any) {
    console.error("Eachlabs API error:", error);

    if (error.response) {
      // API returned an error response
      return {
        success: false,
        error: error.response.data?.message || error.response.statusText,
      };
    } else if (error.request) {
      // Request was made but no response received
      return {
        success: false,
        error: "No response from Eachlabs API",
      };
    } else {
      // Error in request setup
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

/**
 * Poll job status if generation is async
 */
export async function pollJobStatus(jobId: string): Promise<MusicGenerationResponse> {
  if (!API_KEY) {
    throw new Error("EACHLABS_API_KEY is not configured");
  }

  try {
    const response = await axios.get(`${EACHLABS_API_URL}/${jobId}`, {
      headers: {
        "X-API-KEY": API_KEY,
      },
      timeout: 30000,
    });

    const data = response.data;

    if (data.status === "completed" && data.output?.audio_url) {
      return {
        success: true,
        audioUrl: data.output.audio_url,
        status: "completed",
      };
    } else if (data.status === "failed") {
      return {
        success: false,
        error: data.error || "Generation failed",
        status: "failed",
      };
    } else {
      return {
        success: true,
        jobId: jobId,
        status: data.status || "processing",
      };
    }
  } catch (error: any) {
    console.error("Job polling error:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Download audio file from URL
 */
export async function downloadAudio(audioUrl: string): Promise<Buffer> {
  try {
    const response = await axios.get(audioUrl, {
      responseType: "arraybuffer",
      timeout: 60000,
    });

    return Buffer.from(response.data);
  } catch (error: any) {
    console.error("Audio download error:", error);
    throw new Error(`Failed to download audio: ${error.message}`);
  }
}

/**
 * Validate API key by making a test request
 */
export async function validateApiKey(): Promise<boolean> {
  if (!API_KEY) {
    return false;
  }

  try {
    // Make a minimal test request
    const response = await axios.post(
      EACHLABS_API_URL,
      {
        model: "text-to-song",
        version: "0.0.1",
        input: {
          prompt: "test",
        },
      },
      {
        headers: {
          "X-API-KEY": API_KEY,
          "Content-Type": "application/json",
        },
        timeout: 10000,
      }
    );

    // If we get any response (not 401/403), the key is valid
    return response.status !== 401 && response.status !== 403;
  } catch (error: any) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      return false;
    }
    // Other errors might be rate limits or service issues, assume key is valid
    return true;
  }
}
