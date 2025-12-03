import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import DashboardNav from "@/components/DashboardNav";
import { trpc } from "@/lib/trpc";
import {
  FileText,
  Download,
  Plus,
  Loader2,
  Search,
  CheckCircle,
  Copy,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Certificates() {
  const { isAuthenticated } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [generateForm, setGenerateForm] = useState({
    sessionId: "",
    trackTitle: "",
    artistName: "",
    genre: "",
  });

  const { data: certificates, isLoading, refetch } =
    trpc.certificates.list.useQuery(undefined, {
      enabled: isAuthenticated,
    });

  const { data: sessions } = trpc.sessions.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const generateMutation = trpc.certificates.generate.useMutation({
    onSuccess: () => {
      toast.success("Certificate generated successfully!");
      setGenerateForm({
        sessionId: "",
        trackTitle: "",
        artistName: "",
        genre: "",
      });
      setShowGenerateForm(false);
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to generate certificate");
    },
  });

  const handleGenerateCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateForm.sessionId || !generateForm.trackTitle || !generateForm.artistName) {
      toast.error("Please fill in all required fields");
      return;
    }

    generateMutation.mutate({
      sessionId: parseInt(generateForm.sessionId),
      trackTitle: generateForm.trackTitle,
      artistName: generateForm.artistName,
      genre: generateForm.genre,
    });
  };

  const handleCopyCertificateNumber = (certificateNumber: string) => {
    navigator.clipboard.writeText(certificateNumber);
    toast.success("Certificate number copied!");
  };

  const filteredCertificates = certificates?.filter(
    (cert) =>
      cert.trackTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.artistName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.certificateNumber.toLowerCase().includes(searchTerm.toLowerCase())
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
              <h2 className="text-3xl font-bold text-white mb-2">Certificates</h2>
              <p className="text-slate-400">
                Generate and manage your human authorship certificates
              </p>
            </div>
            <Button
              onClick={() => setShowGenerateForm(!showGenerateForm)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Generate Certificate
            </Button>
          </div>

          {/* Generate Form */}
          {showGenerateForm && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="bg-slate-800/50 border-slate-700/50 mb-6">
                <CardContent className="p-6">
                  <form onSubmit={handleGenerateCertificate} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Session *
                      </label>
                      <select
                        value={generateForm.sessionId}
                        onChange={(e) =>
                          setGenerateForm({
                            ...generateForm,
                            sessionId: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white"
                      >
                        <option value="">Select a session</option>
                        {sessions?.map((session) => (
                          <option key={session.id} value={session.id}>
                            {session.title} ({parseFloat(session.humanPercentage as any).toFixed(1)}% human)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Track Title *
                        </label>
                        <Input
                          placeholder="e.g., Midnight Echoes"
                          value={generateForm.trackTitle}
                          onChange={(e) =>
                            setGenerateForm({
                              ...generateForm,
                              trackTitle: e.target.value,
                            })
                          }
                          className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Artist Name *
                        </label>
                        <Input
                          placeholder="e.g., Neon Dreams"
                          value={generateForm.artistName}
                          onChange={(e) =>
                            setGenerateForm({
                              ...generateForm,
                              artistName: e.target.value,
                            })
                          }
                          className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Genre (Optional)
                      </label>
                      <Input
                        placeholder="e.g., Electronic"
                        value={generateForm.genre}
                        onChange={(e) =>
                          setGenerateForm({
                            ...generateForm,
                            genre: e.target.value,
                          })
                        }
                        className="bg-slate-700/50 border-slate-600 text-white placeholder-slate-400"
                      />
                    </div>

                    <div className="flex gap-3">
                      <Button
                        type="submit"
                        disabled={generateMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {generateMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          "Generate Certificate"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowGenerateForm(false)}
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
              placeholder="Search certificates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-slate-800/50 border-slate-700/50 text-white placeholder-slate-400"
            />
          </div>
        </motion.div>

        {/* Certificates List */}
        {isLoading ? (
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            </CardContent>
          </Card>
        ) : filteredCertificates.length > 0 ? (
          <div className="grid grid-cols-1 gap-6">
            {filteredCertificates.map((cert, idx) => (
              <motion.div
                key={cert.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
              >
                <Card className="bg-slate-800/50 border-slate-700/50 hover:border-slate-600/50 transition-colors">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="h-5 w-5 text-green-400" />
                          <h3 className="text-xl font-semibold text-white">
                            {cert.trackTitle}
                          </h3>
                        </div>
                        <p className="text-slate-400 mb-2">{cert.artistName}</p>
                        {cert.genre && (
                          <p className="text-slate-500 text-sm mb-2">{cert.genre}</p>
                        )}
                      </div>
                      <Badge
                        variant={cert.status === "active" ? "default" : "secondary"}
                      >
                        {cert.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-4 pb-4 border-b border-slate-700/50">
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Human %</p>
                        <p className="text-2xl font-bold text-green-400">
                          {parseFloat(cert.humanPercentage as any).toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs mb-1">AI %</p>
                        <p className="text-2xl font-bold text-purple-400">
                          {parseFloat(cert.aiPercentage as any).toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs mb-1">Issued</p>
                        <p className="text-sm text-white">
                          {new Date(cert.issuedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-slate-400">Certificate #:</p>
                        <code className="text-xs bg-slate-700/50 px-2 py-1 rounded text-slate-300">
                          {cert.certificateNumber}
                        </code>
                        <button
                          onClick={() =>
                            handleCopyCertificateNumber(cert.certificateNumber)
                          }
                          className="text-slate-400 hover:text-slate-300"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {cert.certificatePdfUrl && (
                        <a
                          href={cert.certificatePdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-blue-400 border-blue-400/50 hover:bg-blue-400/10"
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download PDF
                          </Button>
                        </a>
                      )}
                      {cert.certificateJsonUrl && (
                        <a
                          href={cert.certificateJsonUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-400 border-green-400/50 hover:bg-green-400/10"
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download JSON
                          </Button>
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : (
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardContent className="p-12 text-center">
              <FileText className="h-12 w-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 mb-4">
                {searchTerm
                  ? "No certificates match your search"
                  : "No certificates yet"}
              </p>
              {!searchTerm && (
                <Button
                  onClick={() => setShowGenerateForm(true)}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Generate First Certificate
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
