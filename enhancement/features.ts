/**
 * Enhancement Mode Feature Flags
 * 
 * Controls the new "Import & Enhance" functionality.
 * All enhancement features are gated behind these flags.
 */

export const ENHANCEMENT_FEATURES = {
  /**
   * Master toggle for enhancement mode
   * Set to false in production until ready to launch
   */
  ENABLE_ENHANCEMENT: process.env.ENABLE_ENHANCEMENT === 'true',
  
  /**
   * GPU device for enhancement processing
   */
  ENH_GPU_DEVICE: process.env.ENH_GPU_DEVICE || 'cuda:0',
  
  /**
   * Number of worker processes for enhancement
   */
  ENH_WORKERS: parseInt(process.env.ENH_WORKERS || '2', 10),
  
  /**
   * Maximum file size for imports (in bytes)
   * Default: 100MB
   */
  MAX_IMPORT_SIZE: parseInt(process.env.MAX_IMPORT_SIZE || '104857600', 10),
  
  /**
   * Supported import formats
   */
  SUPPORTED_FORMATS: ['wav', 'mp3', 'flac', 'ogg', 'm4a'],
  
  /**
   * Cost target per enhancement (in USD)
   */
  COST_TARGET: 0.05,
  
  /**
   * Quality uplift target (percentage)
   */
  QUALITY_TARGET: 25,
  
  /**
   * Time target for import-to-certificate (in seconds)
   */
  TIME_TARGET: 180,
} as const;

/**
 * Check if enhancement mode is enabled
 */
export function isEnhancementEnabled(): boolean {
  return ENHANCEMENT_FEATURES.ENABLE_ENHANCEMENT;
}

/**
 * Throw error if enhancement mode is disabled
 */
export function requireEnhancement(): void {
  if (!isEnhancementEnabled()) {
    throw new Error('Enhancement mode is not enabled. Set ENABLE_ENHANCEMENT=true to use this feature.');
  }
}

/**
 * Check if a file format is supported for import
 */
export function isSupportedFormat(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ext ? ENHANCEMENT_FEATURES.SUPPORTED_FORMATS.includes(ext) : false;
}
