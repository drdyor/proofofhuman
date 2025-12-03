import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import DashboardNav from "@/components/DashboardNav";
import { trpc } from "@/lib/trpc";
import {
  Loader2,
  Plug,
  Check,
  AlertCircle,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const PLATFORM_ICONS: Record<string, string> = {
  suno: "🎵",
  udio: "🎧",
  ableton: "🎹",
  logic_pro: "🎛️",
  fl_studio: "🎚️",
  reaper: "🎼",
  cubase: "🎹",
  studio_one: "🎸",
};

export default function Integrations() {
  const { isAuthenticated } = useAuth();
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");

  const { data: templates, isLoading: templatesLoading } =
    trpc.integrations.getTemplates.useQuery(undefined, {
      enabled: isAuthenticated,
    });

  const { data: userIntegrations, isLoading: integrationsLoading, refetch } =
    trpc.integrations.list.useQuery(undefined, {
      enabled: isAuthenticated,
    });

  const connectMutation = trpc.integrations.connect.useMutation({
    onSuccess: () => {
      toast.success("Integration connected successfully!");
      setSelectedPlatform(null);
      setApiKey("");
      setWebhookUrl("");
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to connect integration");
    },
  });

  const disconnectMutation = trpc.integrations.disconnect.useMutation({
    onSuccess: () => {
      toast.success("Integration disconnected!");
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to disconnect integration");
    },
  });

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlatform) return;

    const template = templates?.find((t) => t.platform === selectedPlatform);
    if (template?.requiresApiKey && !apiKey.trim()) {
      toast.error("API key is required");
      return;
    }

    connectMutation.mutate({
      platform: selectedPlatform,
      apiKey: apiKey || undefined,
      webhookUrl: webhookUrl || undefined,
    });
  };

  const getIntegrationStatus = (platform: string) => {
    return userIntegrations?.find((i) => i.platform === platform);
  };

  const isLoading = templatesLoading || integrationsLoading;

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
          <h2 className="text-3xl font-bold text-white mb-2">Integrations</h2>
          <p className="text-slate-400">
            Connect your music creation tools to automatically track activities
          </p>
        </motion.div>

        {isLoading ? (
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates?.map((template, idx) => {
              const status = getIntegrationStatus(template.platform);
              const isConnected = status?.status === "connected";

              return (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: idx * 0.05 }}
                >
                  <Card className="bg-slate-800/50 border-slate-700/50 hover:border-slate-600/50 transition-colors">
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">
                            {PLATFORM_ICONS[template.platform] || "🎵"}
                          </span>
                          <div>
                            <CardTitle className="text-white">
                              {template.displayName}
                            </CardTitle>
                            <p className="text-sm text-slate-400 mt-1">
                              {template.description}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={isConnected ? "default" : "secondary"}
                          className="flex items-center gap-1"
                        >
                          {isConnected ? (
                            <>
                              <Check className="h-3 w-3" />
                              Connected
                            </>
                          ) : (
                            <>
                              <AlertCircle className="h-3 w-3" />
                              Not Connected
                            </>
                          )}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {isConnected && status ? (
                        <>
                          <div className="p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                            <p className="text-sm text-green-400">
                              ✓ Last synced:{" "}
                              {status.lastSyncedAt
                                ? new Date(status.lastSyncedAt).toLocaleString()
                                : "Never"}
                            </p>
                          </div>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              disconnectMutation.mutate({
                                integrationId: status.id,
                              })
                            }
                            disabled={disconnectMutation.isPending}
                            className="w-full"
                          >
                            {disconnectMutation.isPending ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Disconnecting...
                              </>
                            ) : (
                              <>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Disconnect
                              </>
                            )}
                          </Button>
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-slate-400">
                            {template.setupInstructions}
                          </p>

                          {selectedPlatform === template.platform ? (
                            <form onSubmit={handleConnect} className="space-y-3">
                              {template.requiresApiKey && (
                                <div>
                                  <label className="block text-sm font-medium text-white mb-1">
                                    API Key
                                  </label>
                                  <Input
                                    type="password"
                                    placeholder="Enter your API key"
                                    value={apiKey}
                                    onChange={(e) => setApiKey(e.target.value)}
                                    className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                                  />
                                </div>
                              )}

                              {template.webhookSupported && (
                                <div>
                                  <label className="block text-sm font-medium text-white mb-1">
                                    Webhook URL (Optional)
                                  </label>
                                  <Input
                                    type="url"
                                    placeholder="https://..."
                                    value={webhookUrl}
                                    onChange={(e) => setWebhookUrl(e.target.value)}
                                    className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                                  />
                                </div>
                              )}

                              <div className="flex gap-2">
                                <Button
                                  type="submit"
                                  disabled={connectMutation.isPending}
                                  size="sm"
                                  className="flex-1 bg-green-600 hover:bg-green-700"
                                >
                                  {connectMutation.isPending ? (
                                    <>
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                      Connecting...
                                    </>
                                  ) : (
                                    "Connect"
                                  )}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedPlatform(null);
                                    setApiKey("");
                                    setWebhookUrl("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <Button
                              onClick={() => setSelectedPlatform(template.platform)}
                              size="sm"
                              className="w-full bg-blue-600 hover:bg-blue-700"
                            >
                              <Plug className="mr-2 h-4 w-4" />
                              Connect
                            </Button>
                          )}

                          {template.documentationUrl && (
                            <a
                              href={template.documentationUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                            >
                              View Documentation
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
