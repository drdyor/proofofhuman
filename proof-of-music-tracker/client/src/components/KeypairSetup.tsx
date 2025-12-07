/**
 * Keypair Setup Wizard
 * First-time setup for generating Ed25519 keypair
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Key, Lock, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useKeypair } from '@/hooks/useKeypair';
import { useAuth } from '@/_core/hooks/useAuth';

interface KeypairSetupProps {
  onComplete?: () => void;
}

export function KeypairSetup({ onComplete }: KeypairSetupProps) {
  const { user } = useAuth();
  const { generateKeypair, isGenerating } = useKeypair(user?.id);

  const [step, setStep] = useState<'intro' | 'password' | 'success'>('intro');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [generatedPublicKey, setGeneratedPublicKey] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (password !== confirmPassword) {
      alert('Passwords do not match');
      return;
    }

    if (password.length < 8) {
      alert('Password must be at least 8 characters');
      return;
    }

    const publicKey = await generateKeypair(password);
    if (publicKey) {
      setGeneratedPublicKey(publicKey);
      setStep('success');
    }
  };

  const handleComplete = () => {
    setPassword('');
    setConfirmPassword('');
    onComplete?.();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        {step === 'intro' && (
          <Card className="border-slate-700 bg-slate-900/50 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <Shield className="h-8 w-8 text-blue-400" />
                <CardTitle className="text-2xl">Setup Cryptographic Keypair</CardTitle>
              </div>
              <CardDescription className="text-slate-400">
                To use Proof-of-Music, you need an Ed25519 keypair to sign your activity events.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Key className="h-5 w-5 text-green-400 mt-1 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-white mb-1">Public Key</h3>
                    <p className="text-sm text-slate-400">
                      Registered with ProofOfMusic to verify your signatures. Safe to share.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-red-400 mt-1 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-white mb-1">Private Key</h3>
                    <p className="text-sm text-slate-400">
                      Stored encrypted in your browser's IndexedDB. <strong>Never leaves your device.</strong>
                    </p>
                  </div>
                </div>
              </div>

              <Alert className="border-amber-500/50 bg-amber-500/10">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                <AlertDescription className="text-amber-200 text-sm">
                  <strong>Important:</strong> Your password encrypts the private key. If you lose it, you'll need to generate a new keypair.
                </AlertDescription>
              </Alert>

              <Button
                onClick={() => setStep('password')}
                className="w-full bg-blue-600 hover:bg-blue-700"
                size="lg"
              >
                Continue to Setup
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 'password' && (
          <Card className="border-slate-700 bg-slate-900/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-2xl">Create Encryption Password</CardTitle>
              <CardDescription className="text-slate-400">
                This password will encrypt your private key in the browser.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-white">
                    Password (min 8 characters)
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter a strong password"
                    className="bg-slate-800 border-slate-600 text-white"
                    autoComplete="new-password"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-white">
                    Confirm Password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="bg-slate-800 border-slate-600 text-white"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {password && confirmPassword && password !== confirmPassword && (
                <Alert className="border-red-500/50 bg-red-500/10">
                  <AlertCircle className="h-4 w-4 text-red-500" />
                  <AlertDescription className="text-red-200 text-sm">
                    Passwords do not match
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={() => setStep('intro')}
                  variant="outline"
                  className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-800"
                  disabled={isGenerating}
                >
                  Back
                </Button>
                <Button
                  onClick={handleGenerate}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  disabled={!password || !confirmPassword || password !== confirmPassword || isGenerating}
                  size="lg"
                >
                  {isGenerating ? 'Generating...' : 'Generate Keypair'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 'success' && (
          <Card className="border-green-500/50 bg-slate-900/50 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <CheckCircle2 className="h-8 w-8 text-green-400" />
                <CardTitle className="text-2xl">Keypair Created!</CardTitle>
              </div>
              <CardDescription className="text-slate-400">
                Your Ed25519 keypair has been generated and registered.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-slate-800/50 rounded-lg p-4 space-y-3">
                <div>
                  <p className="text-sm text-slate-400 mb-1">Public Key (first 64 chars)</p>
                  <p className="font-mono text-xs text-green-400 break-all">
                    {generatedPublicKey?.substring(0, 64)}...
                  </p>
                </div>
              </div>

              <Alert className="border-green-500/50 bg-green-500/10">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <AlertDescription className="text-green-200 text-sm space-y-2">
                  <p><strong>✓ Private Key:</strong> Encrypted and stored in IndexedDB</p>
                  <p><strong>✓ Public Key:</strong> Registered with ProofOfMusic backend</p>
                  <p><strong>✓ Ready:</strong> You can now create sessions and sign events</p>
                </AlertDescription>
              </Alert>

              <Button
                onClick={handleComplete}
                className="w-full bg-blue-600 hover:bg-blue-700"
                size="lg"
              >
                Get Started
              </Button>
            </CardContent>
          </Card>
        )}
      </motion.div>
    </div>
  );
}
