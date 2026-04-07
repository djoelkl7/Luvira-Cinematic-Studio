import { GoogleGenAI } from "@google/genai";
import { GenerationConfig, VideoResult } from "../types";

// Helper to validate and manage the API key from the environment/selection
export const getApiKey = (): string | undefined => {
  // Check localStorage for manual entry first (user override)
  if (typeof window !== 'undefined') {
    const manualKey = localStorage.getItem('manual_gemini_api_key');
    if (manualKey) return manualKey;
  }

  // Then check environment variables
  const envKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (envKey) return envKey;

  return undefined;
};

export const generateVeoVideo = async (
  config: GenerationConfig
): Promise<VideoResult> => {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("API Key is missing. Please select a key.");
  }

  const ai = new GoogleGenAI({ apiKey });

  // Construct the payload for Veo
  // We use veo-3.1-lite-generate-preview as it's the standard lite model
  // It supports 'image' (start) and 'lastFrame' (end) in the config
  const modelId = "veo-3.1-lite-generate-preview";
  
  const requestConfig: any = {
    numberOfVideos: 1,
    resolution: "720p", // Lite model typical res
    aspectRatio: config.aspectRatio,
  };

  if (config.endImage) {
    requestConfig.lastFrame = {
      imageBytes: config.endImage.base64,
      mimeType: config.endImage.mimeType,
    };
  }

  const requestOptions: any = {
    model: modelId,
    prompt: config.prompt,
    config: requestConfig,
  };

  // Add start image if present
  if (config.startImage) {
    requestOptions.image = {
      imageBytes: config.startImage.base64,
      mimeType: config.startImage.mimeType,
    };
  }

  try {
    console.log("Starting video generation operation...", requestOptions);
    let operation = await ai.models.generateVideos(requestOptions);

    console.log("Operation created:", operation);

    // Polling loop
    while (!operation.done) {
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Poll every 5s
      console.log("Polling operation status...");
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    if (operation.error) {
      throw new Error((operation.error.message as string) || "Unknown error during video generation");
    }

    const generatedVideo = operation.response?.generatedVideos?.[0];
    if (!generatedVideo?.video?.uri) {
      throw new Error("No video URI returned in response");
    }

    return {
      videoUri: generatedVideo.video.uri,
      captions: config.captions,
    };

  } catch (error: any) {
    console.error("Video generation failed:", error);
    throw error;
  }
};