import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import DashboardNav from "@/components/DashboardNav";
import { trpc } from "@/lib/trpc";
import {
  Music,
  Plus,
  Search,
  Loader2,
  Play,
  Pause,
  Sparkles,
} from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Sessions() {
  const { isAuthenticated } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [newSession, setNewSession] = useState({
    title: "",
    description: "",
    genre: ""
  });

  const { data: sessions, isLoading, refetch } = trpc.sessions.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const createSessionMutation = trpc.sessions.create.useMutation({
    onSuccess: () => {
      toast.success("🎵 Session created! Start logging your creative process.");
      setNewSession({ title: "", description: "", genre: "" });
      setShowNewSessionForm(false);
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to create session");
    },
  });

  const updateSessionMutation = trpc.sessions.update.useMutation({
    onSuccess: () => {
      toast.success("Session updated!");
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update session");
    },
  });

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSession.title.trim()) {
      toast.error("Please enter a session title");
      return;
    }
    createSessionMutation.mutate({
      title: newSession.title,
      description: newSession.description || undefined,
      genre: newSession.genre || undefined,
    });
  };

  const handleStatusChange = (sessionId: number, newStatus: string) => {
    updateSessionMutation.mutate({
      sessionId,
      status: newStatus as any,
    });
  };

  const filteredSessions = sessions?.filter(
    (session) =>
      session.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      session.genre?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
      <DashboardNav />

      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-3xl font-bold text-white mb-2">Music Sessions</h2>
              <p className="text-slate-400">Create and manage your music creation sessions</p>
            </div>
            <Button
              onClick={() => setShowNewSessionForm(!showNewSessionForm)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              New Session
            </Button>
          </div>

          {/* New Session Form */}
          {showNewSessionForm && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-sm mb-6">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500/20 rounded-lg">
                      <Sparkles className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <CardTitle className="text-white">Start a New Project</CardTitle>
                      <p className="text-sm text-slate-400 mt-1">
                        Track your creative journey from first idea to final track
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateSession} className="space-y-4">
                    <div>
                      <Label className="text-white text-sm font-medium">
                        Project Title <span className="text-red-400">*</span>
                      </Label>
                      <Input
                        placeholder="e.g., Summer Vibes EP, Late Night Jazz Session..."
                        value={newSession.title}
                        onChange={(e) =>
                          setNewSession({ ...newSession, title: e.target.value })
                        }
                        className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400 mt-2"
                        disabled={createSessionMutation.isPending}
                        autoFocus
                      />
                    </div>

                    <div>
                      <Label className="text-white text-sm font-medium">
                        Description
                      </Label>
                      <Textarea
                        placeholder="What's the vibe? What inspired this project?"
                        value={newSession.description}
                        onChange={(e) =>
                          setNewSession({ ...newSession, description: e.target.value })
                        }
                        className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400 mt-2 min-h-[80px]"
                        disabled={createSessionMutation.isPending}
                      />
                    </div>

                    <div>
                      <Label className="text-white text-sm font-medium">Genre</Label>
                      <Input
                        placeholder="Electronic, Hip-Hop, Jazz, etc."
                        value={newSession.genre}
                        onChange={(e) =>
                          setNewSession({ ...newSession, genre: e.target.value })
                        }
                        className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400 mt-2"
                        disabled={createSessionMutation.isPending}
                      />
                    </div>

                    <div className="flex gap-3 pt-4">
                      <Button
                        type="submit"
                        disabled={createSessionMutation.isPending}
                        className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                        size="lg"
                      >
                        {createSessionMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Sparkles className="mr-2 h-4 w-4" />
                            Start Project
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setShowNewSessionForm(false);
                          setNewSession({ title: "", description: "", genre: "" });
                        }}
                        disabled={createSessionMutation.isPending}
                        className="border-slate-600"
                        size="lg"
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </motion.div>

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-6"
        >
          <div className="relative">
            <Search className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
            <Input
              placeholder="Search sessions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-slate-800/50 border-slate-700/50 text-white placeholder-slate-400"
            />
          </div>
        </motion.div>

        {/* Sessions List */}
        {isLoading ? (
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            </CardContent>
          </Card>
        ) : filteredSessions.length > 0 ? (
          <div className="grid grid-cols-1 gap-6">
            {filteredSessions.map((session, idx) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
              >
                <Link href={`/sessions/${session.id}`}>
                  <a>
                    <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-sm hover:border-slate-600/50 transition-colors cursor-pointer">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex-1">
                            <h3 className="text-xl font-semibold text-white mb-1">
                              {session.title}
                            </h3>
                            {session.genre && (
                              <p className="text-slate-400 text-sm mb-2">{session.genre}</p>
                            )}
                          </div>
                          <Badge
                            variant={
                              session.status === "active"
                                ? "default"
                                : session.status === "completed"
                                  ? "secondary"
                                  : "outline"
                            }
                          >
                            {session.status}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 pb-4 border-b border-slate-700/50">
                          <div>
                            <p className="text-slate-400 text-xs mb-1">Activities</p>
                            <p className="text-lg font-semibold text-white">
                              {session.totalActivities}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400 text-xs mb-1">Human</p>
                            <p className="text-lg font-semibold text-green-400">
                              {parseFloat(session.humanPercentage as any).toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400 text-xs mb-1">AI</p>
                            <p className="text-lg font-semibold text-purple-400">
                              {parseFloat(session.aiPercentage as any).toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400 text-xs mb-1">Created</p>
                            <p className="text-sm text-white">
                              {new Date(session.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.preventDefault();
                              handleStatusChange(
                                session.id,
                                session.status === "active" ? "paused" : "active"
                              );
                            }}
                            className="text-blue-400 hover:text-blue-300"
                          >
                            {session.status === "active" ? (
                              <>
                                <Pause className="mr-1 h-4 w-4" />
                                Pause
                              </>
                            ) : (
                              <>
                                <Play className="mr-1 h-4 w-4" />
                                Resume
                              </>
                            )}
                          </Button>
                          {session.status !== "completed" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.preventDefault();
                                handleStatusChange(session.id, "completed");
                              }}
                              className="text-green-400 hover:text-green-300"
                            >
                              Complete
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </a>
                </Link>
              </motion.div>
            ))}
          </div>
        ) : (
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 text-center">
              <Music className="h-12 w-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 mb-4">
                {searchTerm ? "No sessions match your search" : "No sessions yet"}
              </p>
              {!searchTerm && (
                <Button
                  onClick={() => setShowNewSessionForm(true)}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create First Session
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
