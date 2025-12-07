/**
 * Collaborator Manager Component
 * Add, view, and remove collaborators from sessions
 * Supports viewer role for legal teams
 */

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, Plus, X, Eye, Edit3, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface CollaboratorManagerProps {
  sessionId: number;
  isOwner: boolean;
}

export function CollaboratorManager({ sessionId, isOwner }: CollaboratorManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'collaborator' | 'viewer'>('collaborator');

  const { data: collaborators, isLoading, refetch } = trpc.collaborators.list.useQuery(
    { sessionId },
    { enabled: !!sessionId }
  );

  const addMutation = trpc.collaborators.add.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      setEmail('');
      setShowAddForm(false);
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to add collaborator');
    },
  });

  const removeMutation = trpc.collaborators.remove.useMutation({
    onSuccess: () => {
      toast.success('Collaborator removed');
      refetch();
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to remove collaborator');
    },
  });

  const handleAddCollaborator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Please enter an email address');
      return;
    }
    addMutation.mutate({ sessionId, userEmail: email, role });
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner':
        return <Users className="h-4 w-4" />;
      case 'collaborator':
        return <Edit3 className="h-4 w-4" />;
      case 'viewer':
        return <Eye className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'owner':
        return <Badge variant="default">Owner</Badge>;
      case 'collaborator':
        return <Badge variant="secondary">Collaborator</Badge>;
      case 'viewer':
        return <Badge variant="outline">Viewer</Badge>;
      default:
        return <Badge>{role}</Badge>;
    }
  };

  return (
    <Card className="border-slate-700 bg-slate-900/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-400" />
            <CardTitle>Team Access</CardTitle>
          </div>
          {isOwner && (
            <Button
              size="sm"
              onClick={() => setShowAddForm(!showAddForm)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          )}
        </div>
        <CardDescription>
          Manage collaborators and view-only access for legal review
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Add Form */}
        {showAddForm && isOwner && (
          <Card className="border-slate-700 bg-slate-800/50">
            <CardContent className="pt-6">
              <form onSubmit={handleAddCollaborator} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-white">Email Address</Label>
                  <Input
                    type="email"
                    placeholder="collaborator@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-700/50 border-slate-600 text-white"
                    disabled={addMutation.isPending}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white">Role</Label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'collaborator' | 'viewer')}
                    className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-lg text-white"
                    disabled={addMutation.isPending}
                  >
                    <option value="collaborator">Collaborator (Can edit)</option>
                    <option value="viewer">Viewer (View-only for legal)</option>
                  </select>
                </div>

                {/* Role Descriptions */}
                <Alert className="border-blue-500/50 bg-blue-500/10">
                  <AlertCircle className="h-4 w-4 text-blue-400" />
                  <AlertDescription className="text-blue-200 text-xs">
                    {role === 'collaborator' ? (
                      <>
                        <strong>Collaborator:</strong> Can commit changes and view full history
                      </>
                    ) : (
                      <>
                        <strong>Viewer:</strong> View-only access for legal teams, compliance review, or stakeholders
                      </>
                    )}
                  </AlertDescription>
                </Alert>

                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={addMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {addMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Add Collaborator
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                    className="border-slate-600"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Collaborators List */}
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
          </div>
        ) : collaborators && collaborators.length > 0 ? (
          <div className="space-y-2">
            {collaborators.map((collab) => (
              <div
                key={collab.id}
                className="flex items-center justify-between p-3 bg-slate-800/30 rounded-lg border border-slate-700/50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-500/20">
                    {getRoleIcon(collab.role)}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {collab.userName || 'Unknown'}
                    </p>
                    <p className="text-xs text-slate-400">{collab.userEmail}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getRoleBadge(collab.role)}
                  {isOwner && collab.role !== 'owner' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeMutation.mutate({ collaboratorId: collab.id })}
                      disabled={removeMutation.isPending}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center p-6 text-slate-400 text-sm">
            No collaborators yet
          </div>
        )}

        {/* Info Box */}
        <Alert className="border-slate-700/50 bg-slate-800/30">
          <Eye className="h-4 w-4 text-slate-400" />
          <AlertDescription className="text-slate-400 text-xs">
            <strong className="text-white">View-only access:</strong> Perfect for legal teams, PROs, and stakeholders who need to verify your creative process without editing rights.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
