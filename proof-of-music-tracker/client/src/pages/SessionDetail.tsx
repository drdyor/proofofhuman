import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import DashboardNav from "@/components/DashboardNav";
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
  const { isAuthenticated } = useAuth();
  const { id } = useParams();
  const sessionId = parseInt(id as string);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activityForm, setActivityForm] = useState({
    type: "human" as "human" | "ai",
    action: "",
    category: "melody",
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
      toast.success("Activity logged successfully!");
      setActivityForm({
        type: "human",
        action: "",
        category: "melody",
        description: "",
        source: "manual",
      });
      setShowActivityForm(false);
      refetchActivities();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to log activity");
    },
  });

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityForm.action.trim()) {
      toast.error("Please enter an action description");
      return;
    }
    logActivityMutation.mutate({
      sessionId,
      type: activityForm.type,
      action: activityForm.action,
      category: activityForm.category as any,
      description: activityForm.description,
      source: activityForm.source,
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
              <h3 className="text-2xl font-bold text-white">Activity Log</h3>
              <Button
                onClick={() => setShowActivityForm(!showActivityForm)}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="mr-2 h-4 w-4" />
                Log Activity
              </Button>
            </div>

            {/* Activity Form */}
            {showActivityForm && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="bg-slate-800/50 border-slate-700/50 mb-6">
                  <CardContent className="p-6">
                    <form onSubmit={handleLogActivity} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-white mb-2">
                            Activity Type
                          </label>
                          <select
                            value={activityForm.type}
                            onChange={(e) =>
                              setActivityForm({
                                ...activityForm,
                                type: e.target.value as "human" | "ai",
                              })
                            }
                            className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white"
                          >
                            <option value="human">Human</option>
                            <option value="ai">AI</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-white mb-2">
                            Category
                          </label>
                          <select
                            value={activityForm.category}
                            onChange={(e) =>
                              setActivityForm({
                                ...activityForm,
                                category: e.target.value,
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

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Action
                        </label>
                        <Input
                          placeholder="e.g., Added melody, Generated harmony"
                          value={activityForm.action}
                          onChange={(e) =>
                            setActivityForm({
                              ...activityForm,
                              action: e.target.value,
                            })
                          }
                          className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Source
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

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Description (Optional)
                        </label>
                        <Textarea
                          placeholder="Add more details about this activity..."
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

                      <div className="flex gap-3">
                        <Button
                          type="submit"
                          disabled={logActivityMutation.isPending}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          {logActivityMutation.isPending ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Logging...
                            </>
                          ) : (
                            "Log Activity"
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowActivityForm(false)}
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
                    <Card className="bg-slate-800/50 border-slate-700/50">
                      <CardContent className="p-4">
                        <div className="flex gap-4">
                          <div className="flex-shrink-0">
                            {activity.type === "human" ? (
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
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-white">
                                {activity.action}
                              </h4>
                              <Badge variant="outline" className="text-xs">
                                {activity.category}
                              </Badge>
                              {activity.source && (
                                <Badge variant="secondary" className="text-xs">
                                  {activity.source}
                                </Badge>
                              )}
                            </div>
                            {activity.description && (
                              <p className="text-slate-400 text-sm mb-2">
                                {activity.description}
                              </p>
                            )}
                            <p className="text-xs text-slate-500">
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
          </motion.div>
        </div>
      </main>
    </div>
  );
}
