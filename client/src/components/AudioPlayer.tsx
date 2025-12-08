import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.js";
import TimelinePlugin from "wavesurfer.js/dist/plugins/timeline.js";
import MinimapPlugin from "wavesurfer.js/dist/plugins/minimap.js";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Scissors,
  Download,
  Undo,
  Redo,
} from "lucide-react";
import { Card } from "@/components/ui/card";

interface AudioPlayerProps {
  audioUrl: string;
  trackId?: number;
  onEdit?: (editEvent: EditEvent) => void;
  editable?: boolean;
}

interface EditEvent {
  eventType: string;
  action: string;
  parameters: Record<string, any>;
  timestamp: Date;
}

export function AudioPlayer({ audioUrl, trackId, onEdit, editable = false }: AudioPlayerProps) {
  const waveformRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<RegionsPlugin | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedRegion, setSelectedRegion] = useState<any>(null);

  // Initialize WaveSurfer
  useEffect(() => {
    if (!waveformRef.current) return;

    const regions = RegionsPlugin.create();
    const timeline = TimelinePlugin.create({
      height: 20,
      insertPosition: "beforebegin",
      style: {
        color: "#6b7280",
      },
    });

    const minimap = MinimapPlugin.create({
      height: 30,
      waveColor: "#ddd",
      progressColor: "#999",
    });

    const ws = WaveSurfer.create({
      container: waveformRef.current,
      waveColor: "#4f46e5",
      progressColor: "#818cf8",
      cursorColor: "#1e1b4b",
      barWidth: 2,
      barRadius: 3,
      cursorWidth: 2,
      height: 128,
      barGap: 2,
      plugins: [regions, timeline, minimap],
    });

    wavesurferRef.current = ws;
    regionsRef.current = regions;

    // Load audio
    ws.load(audioUrl);

    // Event listeners
    ws.on("ready", () => {
      setDuration(ws.getDuration());
    });

    ws.on("audioprocess", () => {
      setCurrentTime(ws.getCurrentTime());
    });

    ws.on("play", () => setIsPlaying(true));
    ws.on("pause", () => setIsPlaying(false));

    ws.on("finish", () => {
      setIsPlaying(false);
      ws.seekTo(0);
    });

    // Region events
    regions.on("region-created", (region) => {
      if (editable && onEdit) {
        onEdit({
          eventType: "region_created",
          action: "Created audio region for selection/trimming",
          parameters: {
            start: region.start,
            end: region.end,
            duration: region.end - region.start,
          },
          timestamp: new Date(),
        });
      }
    });

    regions.on("region-updated", (region) => {
      if (editable && onEdit) {
        onEdit({
          eventType: "region_updated",
          action: "Modified audio region boundaries",
          parameters: {
            start: region.start,
            end: region.end,
            duration: region.end - region.start,
          },
          timestamp: new Date(),
        });
      }
    });

    regions.on("region-clicked", (region, e) => {
      e.stopPropagation();
      setSelectedRegion(region);
      region.play();
    });

    return () => {
      ws.destroy();
    };
  }, [audioUrl]);

  // Playback controls
  const togglePlayPause = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.playPause();
    }
  };

  const skipBackward = () => {
    if (wavesurferRef.current) {
      const newTime = Math.max(0, currentTime - 5);
      wavesurferRef.current.seekTo(newTime / duration);
      
      if (editable && onEdit) {
        onEdit({
          eventType: "seek",
          action: "Skipped backward 5 seconds",
          parameters: { from: currentTime, to: newTime },
          timestamp: new Date(),
        });
      }
    }
  };

  const skipForward = () => {
    if (wavesurferRef.current) {
      const newTime = Math.min(duration, currentTime + 5);
      wavesurferRef.current.seekTo(newTime / duration);
      
      if (editable && onEdit) {
        onEdit({
          eventType: "seek",
          action: "Skipped forward 5 seconds",
          parameters: { from: currentTime, to: newTime },
          timestamp: new Date(),
        });
      }
    }
  };

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0];
    if (wavesurferRef.current) {
      wavesurferRef.current.setVolume(newVolume);
      setVolume(newVolume);
      setIsMuted(newVolume === 0);
      
      if (editable && onEdit) {
        onEdit({
          eventType: "volume_change",
          action: `Adjusted volume to ${Math.round(newVolume * 100)}%`,
          parameters: { volume: newVolume },
          timestamp: new Date(),
        });
      }
    }
  };

  const toggleMute = () => {
    if (wavesurferRef.current) {
      const newMuted = !isMuted;
      wavesurferRef.current.setVolume(newMuted ? 0 : volume);
      setIsMuted(newMuted);
      
      if (editable && onEdit) {
        onEdit({
          eventType: "mute_toggle",
          action: newMuted ? "Muted audio" : "Unmuted audio",
          parameters: { muted: newMuted },
          timestamp: new Date(),
        });
      }
    }
  };

  const handlePlaybackRateChange = (value: number[]) => {
    const newRate = value[0];
    if (wavesurferRef.current) {
      wavesurferRef.current.setPlaybackRate(newRate);
      setPlaybackRate(newRate);
      
      if (editable && onEdit) {
        onEdit({
          eventType: "playback_rate_change",
          action: `Changed playback speed to ${newRate}x`,
          parameters: { playbackRate: newRate },
          timestamp: new Date(),
        });
      }
    }
  };

  const addRegion = () => {
    if (regionsRef.current) {
      const start = currentTime;
      const end = Math.min(currentTime + 5, duration);
      
      regionsRef.current.addRegion({
        start,
        end,
        color: "rgba(99, 102, 241, 0.3)",
        drag: true,
        resize: true,
      });
    }
  };

  const trimToRegion = () => {
    if (selectedRegion && editable && onEdit) {
      onEdit({
        eventType: "trim",
        action: "Trimmed audio to selected region",
        parameters: {
          start: selectedRegion.start,
          end: selectedRegion.end,
          originalDuration: duration,
          newDuration: selectedRegion.end - selectedRegion.start,
        },
        timestamp: new Date(),
      });
    }
  };

  const downloadAudio = async () => {
    if (editable && onEdit) {
      onEdit({
        eventType: "download",
        action: "Downloaded edited audio file",
        parameters: { url: audioUrl },
        timestamp: new Date(),
      });
    }

    // Download the audio file
    const response = await fetch(audioUrl);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `track-${trackId || "audio"}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <Card className="p-6 space-y-4">
      {/* Waveform */}
      <div ref={waveformRef} className="w-full" />

      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={skipBackward}>
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button size="icon" onClick={togglePlayPause}>
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="icon" onClick={skipForward}>
            <SkipForward className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground ml-2">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {editable && (
            <>
              <Button variant="outline" size="sm" onClick={addRegion}>
                <Scissors className="h-4 w-4 mr-2" />
                Add Region
              </Button>
              {selectedRegion && (
                <Button variant="outline" size="sm" onClick={trimToRegion}>
                  Trim to Region
                </Button>
              )}
            </>
          )}
          <Button variant="outline" size="sm" onClick={downloadAudio}>
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </div>

      {/* Volume & Speed Controls */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 flex-1">
          <Button variant="ghost" size="icon" onClick={toggleMute}>
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
          <Slider
            value={[isMuted ? 0 : volume]}
            onValueChange={handleVolumeChange}
            max={1}
            step={0.01}
            className="w-24"
          />
          <span className="text-sm text-muted-foreground w-12">
            {Math.round((isMuted ? 0 : volume) * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1">
          <span className="text-sm text-muted-foreground">Speed:</span>
          <Slider
            value={[playbackRate]}
            onValueChange={handlePlaybackRateChange}
            min={0.5}
            max={2}
            step={0.1}
            className="w-24"
          />
          <span className="text-sm text-muted-foreground w-12">{playbackRate.toFixed(1)}x</span>
        </div>
      </div>
    </Card>
  );
}
