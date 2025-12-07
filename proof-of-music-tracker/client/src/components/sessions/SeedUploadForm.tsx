/**
 * Seed Upload Form
 * Handles uploading and validating human seeds for session creation
 */

import { useState } from 'react';
import {Music, FileText, FileAudio, Hash, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  HumanSeedType,
  prepareLyricsSeed,
  prepareMidiSeed,
  prepareChordSeed,
  prepareAudioSeed,
  prepareHummedMelodySeed,
  validateSeedClientSide,
  type HumanSeed,
} from '@/lib/seedHelper';

interface SeedUploadFormProps {
  onSeedReady: (seed: HumanSeed) => void;
  disabled?: boolean;
}

export function SeedUploadForm({ onSeedReady, disabled }: SeedUploadFormProps) {
  const [seedType, setSeedType] = useState<HumanSeedType>(HumanSeedType.LYRICS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preparedSeed, setPreparedSeed] = useState<HumanSeed | null>(null);

  // Form fields
  const [lyricsText, setLyricsText] = useState('');
  const [chordsText, setChordsText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [seedTitle, setSeedTitle] = useState('');
  const [seedTopic, setSeedTopic] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      setError(null);
    }
  };

  const handlePrepareSeed = async () => {
    setIsProcessing(true);
    setError(null);

    try {
      let seed: HumanSeed | null = null;

      switch (seedType) {
        case HumanSeedType.LYRICS:
          if (!lyricsText.trim()) {
            throw new Error('Lyrics text is required');
          }
          seed = await prepareLyricsSeed(lyricsText, {
            title: seedTitle || undefined,
            topic: seedTopic || undefined,
          });
          break;

        case HumanSeedType.CHORD_PROGRESSION:
          if (!chordsText.trim()) {
            throw new Error('Chord progression is required');
          }
          const chords = chordsText.split(/[\s,]+/).filter(c => c.trim());
          seed = await prepareChordSeed(chords, {
            title: seedTitle || undefined,
          });
          break;

        case HumanSeedType.MELODY_MIDI:
          if (!uploadedFile) {
            throw new Error('MIDI file is required');
          }
          seed = await prepareMidiSeed(uploadedFile, {
            title: seedTitle || undefined,
          });
          break;

        case HumanSeedType.AUDIO_RECORDING:
          if (!uploadedFile) {
            throw new Error('Audio file is required');
          }
          seed = await prepareAudioSeed(uploadedFile, {
            title: seedTitle || undefined,
          });
          break;

        case HumanSeedType.HUMMED_MELODY:
          if (!uploadedFile) {
            throw new Error('Audio file is required');
          }
          seed = await prepareHummedMelodySeed(uploadedFile, {
            title: seedTitle || undefined,
          });
          break;
      }

      if (seed) {
        // Validate client-side
        const validation = validateSeedClientSide(seed);
        if (!validation.valid) {
          throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
        }

        setPreparedSeed(seed);
        onSeedReady(seed);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to prepare seed');
      console.error('Seed preparation error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetForm = () => {
    setLyricsText('');
    setChordsText('');
    setUploadedFile(null);
    setSeedTitle('');
    setSeedTopic('');
    setPreparedSeed(null);
    setError(null);
  };

  return (
    <Card className="border-slate-700 bg-slate-900/50">
      <CardContent className="pt-6 space-y-6">
        {/* Seed Type Selector */}
        <div className="space-y-2">
          <Label className="text-white">Seed Type</Label>
          <Select
            value={seedType}
            onValueChange={(value) => {
              setSeedType(value as HumanSeedType);
              resetForm();
            }}
            disabled={disabled || !!preparedSeed}
          >
            <SelectTrigger className="bg-slate-800 border-slate-600">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={HumanSeedType.LYRICS}>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Lyrics
                </div>
              </SelectItem>
              <SelectItem value={HumanSeedType.CHORD_PROGRESSION}>
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4" />
                  Chord Progression
                </div>
              </SelectItem>
              <SelectItem value={HumanSeedType.MELODY_MIDI}>
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4" />
                  MIDI File
                </div>
              </SelectItem>
              <SelectItem value={HumanSeedType.AUDIO_RECORDING}>
                <div className="flex items-center gap-2">
                  <FileAudio className="h-4 w-4" />
                  Audio Recording
                </div>
              </SelectItem>
              <SelectItem value={HumanSeedType.HUMMED_MELODY}>
                <div className="flex items-center gap-2">
                  <FileAudio className="h-4 w-4" />
                  Hummed Melody
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Seed Input Fields */}
        {!preparedSeed && (
          <>
            {/* Lyrics Input */}
            {seedType === HumanSeedType.LYRICS && (
              <div className="space-y-2">
                <Label className="text-white">Original Lyrics</Label>
                <Textarea
                  value={lyricsText}
                  onChange={(e) => setLyricsText(e.target.value)}
                  placeholder="Enter your original lyrics (minimum 2 lines)..."
                  className="bg-slate-800 border-slate-600 text-white min-h-32"
                  disabled={disabled}
                />
                <p className="text-xs text-slate-400">
                  {lyricsText.split('\n').filter(l => l.trim()).length} lines
                </p>
              </div>
            )}

            {/* Chord Progression Input */}
            {seedType === HumanSeedType.CHORD_PROGRESSION && (
              <div className="space-y-2">
                <Label className="text-white">Chord Progression</Label>
                <Input
                  value={chordsText}
                  onChange={(e) => setChordsText(e.target.value)}
                  placeholder="e.g., C G Am F (space or comma separated)"
                  className="bg-slate-800 border-slate-600 text-white"
                  disabled={disabled}
                />
                <p className="text-xs text-slate-400">
                  {chordsText.split(/[\s,]+/).filter(c => c.trim()).length} chords
                </p>
              </div>
            )}

            {/* File Upload */}
            {(seedType === HumanSeedType.MELODY_MIDI ||
              seedType === HumanSeedType.AUDIO_RECORDING ||
              seedType === HumanSeedType.HUMMED_MELODY) && (
              <div className="space-y-2">
                <Label className="text-white">
                  {seedType === HumanSeedType.MELODY_MIDI ? 'MIDI File' : 'Audio File'}
                </Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="file"
                    onChange={handleFileUpload}
                    accept={
                      seedType === HumanSeedType.MELODY_MIDI
                        ? '.mid,.midi'
                        : 'audio/*,.mp3,.wav,.ogg'
                    }
                    className="bg-slate-800 border-slate-600 text-white"
                    disabled={disabled}
                  />
                  {uploadedFile && (
                    <CheckCircle2 className="h-5 w-5 text-green-400 flex-shrink-0" />
                  )}
                </div>
                {uploadedFile && (
                  <p className="text-xs text-slate-400">
                    {uploadedFile.name} ({(uploadedFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>
            )}

            {/* Metadata Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-white">Title (Optional)</Label>
                <Input
                  value={seedTitle}
                  onChange={(e) => setSeedTitle(e.target.value)}
                  placeholder="Seed title"
                  className="bg-slate-800 border-slate-600 text-white"
                  disabled={disabled}
                />
              </div>

              {seedType === HumanSeedType.LYRICS && (
                <div className="space-y-2">
                  <Label className="text-white">Topic (Optional)</Label>
                  <Input
                    value={seedTopic}
                    onChange={(e) => setSeedTopic(e.target.value)}
                    placeholder="Song topic"
                    className="bg-slate-800 border-slate-600 text-white"
                    disabled={disabled}
                  />
                </div>
              )}
            </div>

            {/* Prepare Button */}
            <Button
              onClick={handlePrepareSeed}
              disabled={disabled || isProcessing}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {isProcessing ? (
                'Processing...'
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Prepare Seed
                </>
              )}
            </Button>
          </>
        )}

        {/* Prepared Seed Display */}
        {preparedSeed && (
          <div className="space-y-4">
            <Alert className="border-green-500/50 bg-green-500/10">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <AlertDescription className="text-green-200 text-sm">
                Seed prepared and validated successfully!
              </AlertDescription>
            </Alert>

            <div className="bg-slate-800/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Hash className="h-4 w-4" />
                <span>SHA-256 Hash:</span>
              </div>
              <code className="block text-xs font-mono text-green-400 break-all">
                {preparedSeed.hash}
              </code>
            </div>

            <Button
              onClick={resetForm}
              variant="outline"
              className="w-full border-slate-600"
              disabled={disabled}
            >
              Choose Different Seed
            </Button>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <Alert className="border-red-500/50 bg-red-500/10">
            <AlertCircle className="h-4 w-4 text-red-500" />
            <AlertDescription className="text-red-200 text-sm">{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
