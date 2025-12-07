/**
 * Custom Hook for Ed25519 Keypair Management
 * Handles keypair generation, storage, and retrieval
 */

import { useState, useCallback } from 'react';
import { generateAndStoreKeypair, hasKeypair, loadPrivateKey } from '@/lib/crypto';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

export function useKeypair(userId: number | undefined) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [hasLocalKeypair, setHasLocalKeypair] = useState<boolean | null>(null);

  // Check if user has a keypair registered on backend
  const { data: backendStatus, refetch: refetchBackendStatus } = trpc.auth.hasPublicKey.useQuery(
    undefined,
    { enabled: !!userId }
  );

  // Mutation to register public key on backend
  const registerPublicKey = trpc.auth.registerPublicKey.useMutation({
    onSuccess: () => {
      toast.success('Public key registered successfully!');
      refetchBackendStatus();
    },
    onError: (error) => {
      toast.error(`Failed to register public key: ${error.message}`);
    },
  });

  // Check if keypair exists in IndexedDB
  const checkLocalKeypair = useCallback(async () => {
    if (!userId) return;

    setIsChecking(true);
    try {
      const exists = await hasKeypair(userId);
      setHasLocalKeypair(exists);
      return exists;
    } catch (error) {
      console.error('Failed to check local keypair:', error);
      toast.error('Failed to check local keypair');
      return false;
    } finally {
      setIsChecking(false);
    }
  }, [userId]);

  // Generate new keypair and register with backend
  const generateKeypair = useCallback(
    async (password: string) => {
      if (!userId) {
        toast.error('User ID not found');
        return null;
      }

      if (password.length < 8) {
        toast.error('Password must be at least 8 characters');
        return null;
      }

      setIsGenerating(true);
      try {
        // Generate and store keypair locally
        const publicKeyPem = await generateAndStoreKeypair(userId, password);

        // Register public key with backend
        await registerPublicKey.mutateAsync({ publicKey: publicKeyPem });

        // Update local status
        setHasLocalKeypair(true);

        return publicKeyPem;
      } catch (error: any) {
        console.error('Failed to generate keypair:', error);
        toast.error(`Failed to generate keypair: ${error.message || 'Unknown error'}`);
        return null;
      } finally {
        setIsGenerating(false);
      }
    },
    [userId, registerPublicKey]
  );

  // Load private key (for signing operations)
  const unlockPrivateKey = useCallback(
    async (password: string) => {
      if (!userId) {
        toast.error('User ID not found');
        return null;
      }

      try {
        const privateKey = await loadPrivateKey(userId, password);
        toast.success('Private key unlocked successfully!');
        return privateKey;
      } catch (error: any) {
        console.error('Failed to unlock private key:', error);
        toast.error('Failed to unlock private key. Check your password.');
        return null;
      }
    },
    [userId]
  );

  return {
    // Status
    hasLocalKeypair,
    hasBackendKeypair: backendStatus?.hasPublicKey ?? false,
    isFullySetup: hasLocalKeypair && (backendStatus?.hasPublicKey ?? false),
    isGenerating,
    isChecking,

    // Actions
    checkLocalKeypair,
    generateKeypair,
    unlockPrivateKey,
    refetchBackendStatus,
  };
}
