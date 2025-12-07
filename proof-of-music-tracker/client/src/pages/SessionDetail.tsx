import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import DashboardNav from "@/components/DashboardNav";
import { CollaboratorManager } from "@/components/sessions/CollaboratorManager";
import { trpc } from "@/lib/trpc";
import {
  ArrowLeft,
  Loader2,
  Plus,
  User,
  Bot,
  Music,
  Zap,
  FileText,
  GitCommit,
} from "lucide-react";
import { Link, useParams } from "wouter";
import { motion } from "framer-motion";
import { toast } from "sonner";

const ACTIVITY_CATEGORIES = [
  "melody",
  "harmony",
  "lyrics",
  "tempo",
  "recording",
  "editing",
  "arrangement",
  "mixing",
  "mastering",
  "other",
];

const ACTIVITY_SOURCES = [
  "manual",
  "suno",
  "udio",
  "ableton",
  "logic_pro",
  "fl_studio",
];

export default function SessionDetail() {
  const { isAuthenticated, user } = useAuth();
  const { id } = useParams();
  const sessionId = parseInt(id as string);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activityForm, setActivityForm] = useState({
    action: "",
    category: "melody" as typeof ACTIVITY_CATEGORIES[number],
    description: "",
    source: "manual",
  });

  const { data: session, isLoading: sessionLoading } = trpc.sessions.get.useQuery(
    { sessionId },
    { enabled: isAuthenticated && !!sessionId }
  );

  const { data: activities, isLoading: activitiesLoading, refetch: refetchActivities } =
    trpc.activities.getSessionActivities.useQuery(
      { sessionId },
      { enabled: isAuthenticated && !!sessionId }
    );

  const { data: stats } = trpc.activities.getStats.useQuery(
    { sessionId },
    { enabled: isAuthenticated && !!sessionId }
  );

  const { data: checklist } = trpc.compliance.getChecklist.useQuery(
    { sessionId },
    { enabled: isAuthenticated && !!sessionId }
  );

  const logActivityMutation = trpc.activities.log.useMutation({
    onSuccess: () => {
      toast.success("✨ Changes committed!");
      setActivityForm({
        action: "",
        category: "melody",
        description: "",
        source: "manual",
      });
      setShowActivityForm(false);
      refetchActivities();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to commit changes");
    },
  });

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityForm.action.trim()) {
      toast.error("Please describe what you did");
      return;
    }
    // Toyota mode: Simple fields only, platform signs automatically
    logActivityMutation.mutate({
      sessionId,
      action: activityForm.action,
      category: activityForm.category as any,
      description: activityForm.description,
      source: activityForm.source,
      // No crypto fields - platform signs automatically!
    });
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
        <DashboardNav />
        <main className="max-w-7xl mx-auto px-4 py-12">
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
        <DashboardNav />
        <main className="max-w-7xl mx-auto px-4 py-12">
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 text-center">
              <p className="text-slate-400">Session not found</p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
      <DashboardNav />

      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Back Button */}
        <Link href="/sessions">
          <a className="flex items-center gap-2 text-blue-400 hover:text-blue-300 mb-6">
            <ArrowLeft className="h-4 w-4" />
            Back to Sessions
          </a>
        </Link>

        {/* Session Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-3xl font-bold text-white mb-2">{session.title}</h2>
              {session.genre && (
                <p className="text-slate-400 mb-2">{session.genre}</p>
              )}
              <Badge
                variant={session.status === "active" ? "default" : "secondary"}
              >
                {session.status}
              </Badge>
            </div>
            <Link href={`/certificates?sessionId=${sessionId}`}>
              <a>
                <Button className="bg-green-600 hover:bg-green-700">
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Certificate
                </Button>
              </a>
            </Link>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8"
        >
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4">
              <p className="text-slate-400 text-sm mb-1">Total Activities</p>
              <p className="text-2xl font-bold text-white">{stats?.total || 0}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4">
              <p className="text-slate-400 text-sm mb-1">Human Actions</p>
              <p className="text-2xl font-bold text-green-400">{stats?.humanCount || 0}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4">
              <p className="text-slate-400 text-sm mb-1">AI Actions</p>
              <p className="text-2xl font-bold text-purple-400">{stats?.aiCount || 0}</p>
            </CardContent>
          </Card>
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-4">
              <p className="text-slate-400 text-sm mb-1">Human %</p>
              <p className="text-2xl font-bold text-blue-400">
                {stats?.humanPercentage.toFixed(1) || 0}%
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Activities Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="lg:col-span-2"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-white">Version History</h3>
              <Button
                onClick={() => setShowActivityForm(!showActivityForm)}
                size="sm"
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                <GitCommit className="mr-2 h-4 w-4" />
                Commit Changes
              </Button>
            </div>

            {/* Activity Form */}
            {showActivityForm && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="bg-gradient-to-br from-slate-800/80 via-slate-800/50 to-slate-900/80 border-slate-700/50 backdrop-blur-sm mb-6">
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-500/20 rounded-lg">
                        <GitCommit className="h-5 w-5 text-blue-400" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-white">Commit Your Changes</CardTitle>
                        <p className="text-sm text-slate-400 mt-1">
                          Track every creative decision in your version history
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <form onSubmit={handleLogActivity} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-white">
                            What did you do?
                          </label>
                          <Input
                            placeholder="e.g., Added melody, Adjusted tempo, Generated lyrics..."
                            value={activityForm.action}
                            onChange={(e) =>
                              setActivityForm({
                                ...activityForm,
                                action: e.target.value,
                              })
                            }
                            className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                            autoFocus
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="block text-sm font-medium text-white">
                            Category
                          </label>
                          <select
                            value={activityForm.category}
                            onChange={(e) =>
                              setActivityForm({
                                ...activityForm,
                                category: e.target.value as any,
                              })
                            }
                            className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white"
                          >
                            {ACTIVITY_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat.charAt(0).toUpperCase() + cat.slice(1)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-white">
                          Tool/Source
                        </label>
                        <select
                          value={activityForm.source}
                          onChange={(e) =>
                            setActivityForm({
                              ...activityForm,
                              source: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white"
                        >
                          {ACTIVITY_SOURCES.map((src) => (
                            <option key={src} value={src}>
                              {src.toUpperCase().replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-white">
                          Additional Details (Optional)
                        </label>
                        <Textarea
                          placeholder="Any extra context about this change..."
                          value={activityForm.description}
                          onChange={(e) =>
                            setActivityForm({
                              ...activityForm,
                              description: e.target.value,
                            })
                          }
                          className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                          rows={3}
                        />
                      </div>

                      {/* Crypto Preview (Pro Mode teaser) */}
                      <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs text-slate-400 font-medium">Cryptographic Verification</p>
                          <Badge variant="outline" className="text-xs text-purple-400 border-purple-400/30">
                            Pro Mode
                          </Badge>
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-2 text-slate-500">
                            <span className="font-mono">SHA-256 Hash:</span>
                            <span className="text-slate-600">████████████████</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <span className="font-mono">Signature:</span>
                            <span className="text-slate-600">████████████████</span>
                          </div>
                          <p className="text-slate-600 mt-2 text-[10px]">
                            🔒 Platform-signed commits maintain tamper-proof history
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <Button
                          type="submit"
                          disabled={logActivityMutation.isPending}
                          className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                          size="lg"
                        >
                          {logActivityMutation.isPending ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Committing...
                            </>
                          ) : (
                            <>
                              <GitCommit className="mr-2 h-4 w-4" />
                              Commit Changes
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowActivityForm(false)}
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

            {/* Activities List */}
            {activitiesLoading ? (
              <Card className="bg-slate-800/50 border-slate-700/50">
                <CardContent className="p-12 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
                </CardContent>
              </Card>
            ) : activities && activities.length > 0 ? (
              <div className="space-y-3">
                {activities.map((activity, idx) => (
                  <motion.div
                    key={activity.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                  >
                    <Card className="bg-slate-800/50 border-slate-700/50 hover:border-slate-600/50 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex gap-4">
                          <div className="flex-shrink-0">
                            {activity.type?.toLowerCase().includes('human') || activity.source === 'manual' ? (
                              <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                                <User className="h-5 w-5 text-green-400" />
                              </div>
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                                <Bot className="h-5 w-5 text-purple-400" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h4 className="font-semibold text-white">
                                {activity.action}
                              </h4>
                              <Badge variant="outline" className="text-xs">
                                {activity.category}
                              </Badge>
                              {activity.source && (
                                <Badge variant="secondary" className="text-xs">
                                  {activity.source.toUpperCase()}
                                </Badge>
                              )}
                            </div>
                            {activity.description && (
                              <p className="text-slate-400 text-sm mb-2">
                                {activity.description}
                              </p>
                            )}

                            {/* Crypto hash preview */}
                            <div className="flex items-center gap-2 mt-2 p-2 bg-slate-900/30 rounded border border-slate-700/30">
                              <GitCommit className="h-3 w-3 text-slate-500" />
                              <code className="text-xs font-mono text-slate-500">
                                {activity.contentHash ? activity.contentHash.substring(0, 12) : '████████████'}...
                              </code>
                              <Badge variant="outline" className="text-[10px] text-purple-400 border-purple-400/30 ml-auto">
                                Pro
                              </Badge>
                            </div>

                            <p className="text-xs text-slate-500 mt-2">
                              {new Date(activity.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            ) : (
              <Card className="bg-slate-800/50 border-slate-700/50">
                <CardContent className="p-12 text-center">
                  <Music className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                  <p className="text-slate-400">No activities logged yet</p>
                </CardContent>
              </Card>
            )}
          </motion.div>

          {/* Compliance Sidebar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card className="bg-slate-800/50 border-slate-700/50 sticky top-20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-yellow-400" />
                  Compliance Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {checklist ? (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                        <span className="text-sm text-white">Human Melody</span>
                        <input
                          type="checkbox"
                          checked={checklist.hasHumanMelody ?? false}
                          readOnly
                          className="w-4 h-4"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                        <span className="text-sm text-white">Human Lyrics</span>
                        <input
                          type="checkbox"
                          checked={checklist.hasHumanLyrics ?? false}
                          readOnly
                          className="w-4 h-4"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                        <span className="text-sm text-white">Human Recording</span>
                        <input
                          type="checkbox"
                          checked={checklist.hasHumanRecording ?? false}
                          readOnly
                          className="w-4 h-4"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                        <span className="text-sm text-white">Human Arrangement</span>
                        <input
                          type="checkbox"
                          checked={checklist.hasHumanArrangement ?? false}
                          readOnly
                          className="w-4 h-4"
                        />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-700/50">
                      <p className="text-xs text-slate-400 mb-2">Status</p>
                      <Badge
                        variant={
                          checklist.status === "approved"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {checklist.status}
                      </Badge>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-400 text-sm">Loading compliance data...</p>
                )}
              </CardContent>
            </Card>

            {/* Collaborator Manager */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="mt-6"
            >
              <CollaboratorManager
                sessionId={sessionId}
                isOwner={session.userId === user?.id}
              />
            </motion.div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
