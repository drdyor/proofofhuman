import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Loader2, Music, Sparkles, Shield } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function Studio() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();

  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);
  const [currentTrackId, setCurrentTrackId] = useState<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [editEvents, setEditEvents] = useState<any[]>([]);

  const generateMutation = trpc.music.generate.useMutation();
  const createProjectMutation = trpc.projects.create.useMutation();
  const createTrackMutation = trpc.tracks.create.useMutation();
  const createEventMutation = trpc.events.create.useMutation();

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Please enter a music description");
      return;
    }

    if (!projectTitle.trim()) {
      toast.error("Please enter a project title");
      return;
    }

    try {
      toast.info("Generating music... This may take 30-60 seconds");

      // Create project first
      const projectResult = await createProjectMutation.mutateAsync({
        title: projectTitle,
        prompt,
        genre: genre || undefined,
        humanSeedHash: await generateHash(prompt), // Simple hash for MVP
        humanSeedType: "lyrics", // Using prompt as lyrics seed
        sessionSecret: generateSessionSecret(),
      });

      setCurrentProjectId(projectResult.projectId);

      // Generate music
      const result = await generateMutation.mutateAsync({
        prompt,
        genre: genre || undefined,
        provider: "auto",
      });

      if (result.success && result.audioUrl) {
        setAudioUrl(result.audioUrl);

        // Create track record
        const trackResult = await createTrackMutation.mutateAsync({
          projectId: projectResult.projectId,
          audioUrl: result.audioUrl,
          isOriginal: true,
          format: "mp3",
        });

        setCurrentTrackId(trackResult.trackId);

        // Log generation event
        await createEventMutation.mutateAsync({
          projectId: projectResult.projectId,
          trackId: trackResult.trackId,
          eventType: "ai_generation",
          source: "AI_GENERATION",
          category: "generation",
          action: `Generated music with prompt: "${prompt}"`,
          parameters: {
            prompt,
            genre,
            provider: result.provider,
          },
          timestamp: new Date(),
          nonce: generateNonce(),
          contentHash: await generateHash(JSON.stringify({ prompt, genre, timestamp: Date.now() })),
        });

        toast.success(`Music generated successfully using ${result.provider}!`);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to generate music");
    }
  };

  const handleEditEvent = async (event: any) => {
    if (!currentProjectId || !currentTrackId) return;

    try {
      await createEventMutation.mutateAsync({
        projectId: currentProjectId,
        trackId: currentTrackId,
        eventType: event.eventType,
        source: "HUMAN_INPUT",
        category: "editing",
        action: event.action,
        parameters: event.parameters,
        timestamp: event.timestamp,
        nonce: generateNonce(),
        contentHash: await generateHash(JSON.stringify(event)),
      });

      setEditEvents((prev) => [...prev, event]);
      
      // Show toast for significant edits
      if (["trim", "region_created", "volume_change"].includes(event.eventType)) {
        toast.success("Edit recorded for copyright proof");
      }
    } catch (error) {
      console.error("Failed to record edit event:", error);
    }
  };

  const generateHash = async (data: string): Promise<string> => {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const generateNonce = (): string => {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  };

  const generateSessionSecret = (): string => {
    return Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  };

  const calculateHumanPercentage = () => {
    const humanEvents = editEvents.filter((e) => e.source === "HUMAN_INPUT" || e.eventType !== "ai_generation");
    const totalEvents = editEvents.length + 1; // +1 for generation event
    return Math.round((humanEvents.length / totalEvents) * 100);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Authentication Required</CardTitle>
            <CardDescription>Please sign in to use the music studio</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => (window.location.href = "/api/oauth/login")} className="w-full">
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="container mx-auto py-8 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              AI Music Studio
            </h1>
            <p className="text-muted-foreground mt-2">
              Generate music with AI, edit manually, and prove copyright ownership
            </p>
          </div>
          {user && (
            <div className="text-right">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          )}
        </div>

        {/* Generation Form */}
        {!audioUrl && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Music className="h-5 w-5" />
                Create New Music Project
              </CardTitle>
              <CardDescription>
                Describe the music you want to generate. Your prompt becomes part of the copyright proof.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Project Title</Label>
                <Input
                  id="title"
                  placeholder="My Epic Song"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="prompt">Music Description</Label>
                <Textarea
                  id="prompt"
                  placeholder="A upbeat electronic dance track with energetic synths and a catchy melody..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="genre">Genre (Optional)</Label>
                <Input
                  id="genre"
                  placeholder="Electronic, Pop, Rock, etc."
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={generateMutation.isPending || createProjectMutation.isPending}
                className="w-full"
                size="lg"
              >
                {generateMutation.isPending || createProjectMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating Music...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Music
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Audio Player & Editor */}
        {audioUrl && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Audio Editor</CardTitle>
                <CardDescription>
                  Edit your generated music. All edits are tracked for copyright proof.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AudioPlayer
                  audioUrl={audioUrl}
                  trackId={currentTrackId || undefined}
                  onEdit={handleEditEvent}
                  editable={true}
                />
              </CardContent>
            </Card>

            {/* Edit History */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Human Contribution Proof
                </CardTitle>
                <CardDescription>
                  Your edit history proves human creative input for copyright eligibility
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-indigo-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">Human Contribution</p>
                      <p className="text-2xl font-bold text-indigo-600">{calculateHumanPercentage()}%</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Total Edits</p>
                      <p className="text-2xl font-bold">{editEvents.length}</p>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {editEvents.map((event, index) => (
                      <div key={index} className="p-3 bg-gray-50 rounded-lg text-sm">
                        <p className="font-medium">{event.action}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(event.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    ))}
                    {editEvents.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        No edits yet. Start editing to build your copyright proof!
                      </p>
                    )}
                  </div>

                  <Button className="w-full" variant="outline">
                    Generate Copyright Certificate
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
