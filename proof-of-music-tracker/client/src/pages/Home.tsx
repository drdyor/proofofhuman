import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import DashboardNav from "@/components/DashboardNav";
import { trpc } from "@/lib/trpc";
import { 
  Music, 
  TrendingUp, 
  Clock,
  Play,
  ArrowRight,
  Loader2
} from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const { data: sessions, isLoading } = trpc.sessions.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 flex items-center justify-center px-4">
        <div className="max-w-2xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">
              Verify, Certify, and Protect
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500"> Human Creativity</span>
            </h1>
            <p className="text-xl text-slate-300 mb-8">
              Quantify human contribution in AI-assisted music creation for royalty eligibility
            </p>
            <Link href="/auth/login">
              <a className="inline-block">
                <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-700 hover:from-blue-700 hover:to-purple-800">
                  <Play className="mr-2 h-5 w-5" />
                  Get Started
                </Button>
              </a>
            </Link>
          </motion.div>
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: "Total Sessions",
      value: sessions?.length || 0,
      icon: Music,
      color: "bg-blue-500/10 text-blue-400",
    },
    {
      label: "Avg Human %",
      value: sessions && sessions.length > 0 
        ? (sessions.reduce((sum, s) => sum + (parseFloat(s.humanPercentage as any) || 0), 0) / sessions.length).toFixed(1) + "%"
        : "0%",
      icon: TrendingUp,
      color: "bg-purple-500/10 text-purple-400",
    },
    {
      label: "Active Sessions",
      value: sessions?.filter(s => s.status === "active").length || 0,
      icon: Clock,
      color: "bg-green-500/10 text-green-400",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
      <DashboardNav />

      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-12"
        >
          <h2 className="text-3xl font-bold text-white mb-2">Welcome back, {user?.name}!</h2>
          <p className="text-slate-400">Track your music creation sessions and generate compliance certificates</p>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {stats.map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
            >
              <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-sm">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-slate-400 text-sm mb-1">{stat.label}</p>
                      <p className="text-3xl font-bold text-white">{stat.value}</p>
                    </div>
                    <div className={`p-3 rounded-lg ${stat.color}`}>
                      <stat.icon className="h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Recent Sessions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-2xl font-bold text-white">Recent Sessions</h3>
            <Link href="/sessions">
              <a className="text-blue-400 hover:text-blue-300 flex items-center gap-2 text-sm">
                View All <ArrowRight className="h-4 w-4" />
              </a>
            </Link>
          </div>

          {isLoading ? (
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-12 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
              </CardContent>
            </Card>
          ) : sessions && sessions.length > 0 ? (
            <div className="space-y-4">
              {sessions.slice(0, 5).map((session) => (
                <Link key={session.id} href={`/sessions/${session.id}`}>
                  <a>
                    <Card className="bg-slate-800/50 border-slate-700/50 backdrop-blur-sm hover:border-slate-600/50 transition-colors cursor-pointer">
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h4 className="text-lg font-semibold text-white mb-2">{session.title}</h4>
                            <p className="text-slate-400 text-sm mb-3">{session.description}</p>
                            <div className="flex items-center gap-4 text-sm">
                              <span className="text-slate-400">
                                {session.totalActivities} activities
                              </span>
                              <Badge variant={session.status === "active" ? "default" : "secondary"}>
                                {session.status}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-bold text-green-400 mb-1">
                              {parseFloat(session.humanPercentage as any).toFixed(1)}%
                            </div>
                            <p className="text-slate-400 text-xs">Human</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </a>
                </Link>
              ))}
            </div>
          ) : (
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardContent className="p-12 text-center">
                <Music className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400 mb-4">No sessions yet. Start tracking your music creation!</p>
                <Link href="/sessions">
                  <a>
                    <Button className="bg-blue-600 hover:bg-blue-700">
                      <Play className="mr-2 h-4 w-4" />
                      Start New Session
                    </Button>
                  </a>
                </Link>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </main>
    </div>
  );
}
