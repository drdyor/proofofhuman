/**
 * Settings Page
 * User profile and keypair management
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Settings as SettingsIcon, User, Shield } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import DashboardNav from '@/components/DashboardNav';
import { KeypairStatus } from '@/components/KeypairStatus';
import { KeypairSetup } from '@/components/KeypairSetup';
import { useAuth } from '@/_core/hooks/useAuth';

export default function Settings() {
  const { user } = useAuth();
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  if (showSetupWizard) {
    return <KeypairSetup onComplete={() => setShowSetupWizard(false)} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
      <DashboardNav />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="container mx-auto px-4 py-8 max-w-4xl"
      >
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <SettingsIcon className="h-8 w-8 text-blue-400" />
            <h1 className="text-3xl font-bold text-white">Settings</h1>
          </div>
          <p className="text-slate-400">Manage your account and security settings</p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="security" className="space-y-6">
          <TabsList className="bg-slate-900/50 border border-slate-700">
            <TabsTrigger value="profile" className="data-[state=active]:bg-slate-800">
              <User className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="security" className="data-[state=active]:bg-slate-800">
              <Shield className="h-4 w-4 mr-2" />
              Security
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card className="border-slate-700 bg-slate-900/50">
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>Your ProofOfMusic account details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm text-slate-400">Name</label>
                  <div className="p-3 bg-slate-800 rounded-lg border border-slate-700">
                    <p className="text-white">{user?.name || 'Not set'}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-slate-400">Email</label>
                  <div className="p-3 bg-slate-800 rounded-lg border border-slate-700">
                    <p className="text-white">{user?.email || 'Not set'}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-slate-400">User ID</label>
                  <div className="p-3 bg-slate-800 rounded-lg border border-slate-700">
                    <p className="text-white font-mono text-sm">
                      {user?.openId || user?.id || 'Unknown'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-slate-400">Login Method</label>
                  <div className="p-3 bg-slate-800 rounded-lg border border-slate-700">
                    <p className="text-white capitalize">{user?.loginMethod || 'Unknown'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <div className="space-y-6">
              {/* Keypair Status */}
              <KeypairStatus onSetupRequired={() => setShowSetupWizard(true)} />

              {/* Additional Security Settings */}
              <Card className="border-slate-700 bg-slate-900/50">
                <CardHeader>
                  <CardTitle>Security Best Practices</CardTitle>
                  <CardDescription>Recommendations for keeping your account secure</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 text-sm text-slate-300">
                    <li className="flex items-start gap-2">
                      <span className="text-green-400 mt-1">•</span>
                      <span>
                        <strong className="text-white">Private Key Storage:</strong> Your private key is encrypted with your password and stored locally in IndexedDB. It never leaves your browser.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400 mt-1">•</span>
                      <span>
                        <strong className="text-white">Password Security:</strong> Choose a strong, unique password. If you lose it, you'll need to generate a new keypair.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400 mt-1">•</span>
                      <span>
                        <strong className="text-white">Public Key:</strong> Your public key is registered with ProofOfMusic and used to verify your event signatures.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400 mt-1">•</span>
                      <span>
                        <strong className="text-white">Event Signing:</strong> Every activity you log is cryptographically signed with your private key to prove authenticity.
                      </span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
