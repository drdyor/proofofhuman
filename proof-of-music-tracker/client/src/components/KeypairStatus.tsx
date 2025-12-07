/**
 * Keypair Status Display
 * Shows current keypair status and management options
 */

import { useEffect, useState } from 'react';
import { Key, Copy, AlertTriangle, CheckCircle2, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useKeypair } from '@/hooks/useKeypair';
import { useAuth } from '@/_core/hooks/useAuth';
import { toast } from 'sonner';

interface KeypairStatusProps {
  onSetupRequired?: () => void;
}

export function KeypairStatus({ onSetupRequired }: KeypairStatusProps) {
  const { user } = useAuth();
  const {
    hasLocalKeypair,
    hasBackendKeypair,
    isFullySetup,
    isChecking,
    checkLocalKeypair,
  } = useKeypair(user?.id);

  const [publicKeyFingerprint, setPublicKeyFingerprint] = useState<string>('');

  useEffect(() => {
    if (user?.id) {
      checkLocalKeypair();
    }
  }, [user?.id, checkLocalKeypair]);

  // Generate fingerprint from user public key (if available from backend)
  useEffect(() => {
    // In a real implementation, you'd fetch the public key from backend
    // and compute SHA-256 hash to create fingerprint
    // For now, we'll use a placeholder
    if (hasBackendKeypair && user?.publicKey) {
      const fingerprint = user.publicKey.substring(0, 16);
      setPublicKeyFingerprint(fingerprint);
    }
  }, [hasBackendKeypair, user?.publicKey]);

  const handleCopyFingerprint = () => {
    if (publicKeyFingerprint) {
      navigator.clipboard.writeText(publicKeyFingerprint);
      toast.success('Fingerprint copied to clipboard!');
    }
  };

  if (isChecking) {
    return (
      <Card className="border-slate-700 bg-slate-900/50">
        <CardContent className="pt-6">
          <p className="text-center text-slate-400">Checking keypair status...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="border-slate-700 bg-slate-900/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="h-6 w-6 text-blue-400" />
              <div>
                <CardTitle>Cryptographic Keypair</CardTitle>
                <CardDescription>Ed25519 signing key status</CardDescription>
              </div>
            </div>
            {isFullySetup && (
              <Badge className="bg-green-500/20 text-green-400 border-green-500/50">
                Active
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Status Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Local Keypair Status */}
            <div className="flex items-start gap-3 p-4 rounded-lg bg-slate-800/50 border border-slate-700">
              {hasLocalKeypair ? (
                <CheckCircle2 className="h-5 w-5 text-green-400 mt-0.5 flex-shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 flex-shrink-0" />
              )}
              <div>
                <h3 className="font-medium text-white text-sm">Local Storage</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {hasLocalKeypair
                    ? 'Private key encrypted in IndexedDB'
                    : 'No private key found'}
                </p>
              </div>
            </div>

            {/* Backend Registration Status */}
            <div className="flex items-start gap-3 p-4 rounded-lg bg-slate-800/50 border border-slate-700">
              {hasBackendKeypair ? (
                <CheckCircle2 className="h-5 w-5 text-green-400 mt-0.5 flex-shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 flex-shrink-0" />
              )}
              <div>
                <h3 className="font-medium text-white text-sm">Backend Registration</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {hasBackendKeypair
                    ? 'Public key registered'
                    : 'Public key not registered'}
                </p>
              </div>
            </div>
          </div>

          {/* Fingerprint (if available) */}
          {publicKeyFingerprint && (
            <div className="space-y-2">
              <label className="text-sm text-slate-400">Public Key Fingerprint</label>
              <div className="flex items-center gap-2 p-3 bg-slate-800 rounded-lg border border-slate-700">
                <Key className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <code className="flex-1 text-xs font-mono text-green-400">
                  {publicKeyFingerprint}...
                </code>
                <Button
                  onClick={handleCopyFingerprint}
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2"
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}

          {/* Actions */}
          {!isFullySetup && (
            <Alert className="border-amber-500/50 bg-amber-500/10">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <AlertDescription className="text-amber-200 text-sm">
                <p className="mb-2">Keypair setup incomplete. You need a keypair to:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Create sessions with human seeds</li>
                  <li>Sign activity events cryptographically</li>
                  <li>Generate compliance certificates</li>
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {!isFullySetup && onSetupRequired && (
            <Button
              onClick={onSetupRequired}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              Complete Keypair Setup
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
