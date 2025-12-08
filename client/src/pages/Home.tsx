import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Music, Shield, FileCheck, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "wouter";

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="text-center space-y-6 max-w-4xl mx-auto">
          <h1 className="text-6xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Proof of Human
          </h1>
          <p className="text-2xl text-gray-600">
            AI Music Generation + Manual Editing = Copyright Ownership
          </p>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto">
            Generate music with AI, edit it manually, and receive cryptographically-verified proof of human contribution for copyright eligibility.
          </p>

          <div className="flex gap-4 justify-center pt-4">
            {isAuthenticated ? (
              <Link href="/studio">
                <Button size="lg" className="text-lg px-8">
                  <Music className="mr-2 h-5 w-5" />
                  Open Studio
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            ) : (
              <Button
                size="lg"
                className="text-lg px-8"
                onClick={() => (window.location.href = "/api/oauth/login")}
              >
                <Sparkles className="mr-2 h-5 w-5" />
                Get Started Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            )}
          </div>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8 mt-20">
          <Card>
            <CardHeader>
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-4">
                <Music className="h-6 w-6 text-indigo-600" />
              </div>
              <CardTitle>AI Music Generation</CardTitle>
              <CardDescription>
                Generate professional-quality music from text descriptions using state-of-the-art AI models
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Multiple AI providers (Suno, AudioCraft, Eachlabs)</li>
                <li>• Intelligent fallback system</li>
                <li>• Custom genre and style control</li>
                <li>• High-quality audio output</li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="h-6 w-6 text-purple-600" />
              </div>
              <CardTitle>Manual Editing Tools</CardTitle>
              <CardDescription>
                Professional audio editing interface with waveform visualization and real-time feedback
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Wavesurfer.js waveform editor</li>
                <li>• Trim, cut, and splice regions</li>
                <li>• Volume and speed controls</li>
                <li>• All edits cryptographically tracked</li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <FileCheck className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle>Copyright Certificates</CardTitle>
              <CardDescription>
                Receive legally-defensible proof of human creative contribution for copyright claims
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Ed25519 cryptographic signatures</li>
                <li>• Immutable edit event tracking</li>
                <li>• Legal compliance scoring</li>
                <li>• Exportable PDF certificates</li>
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* How It Works */}
        <div className="mt-20 max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          <div className="space-y-8">
            <div className="flex gap-6 items-start">
              <div className="w-12 h-12 bg-indigo-600 text-white rounded-full flex items-center justify-center flex-shrink-0 text-xl font-bold">
                1
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Generate with AI</h3>
                <p className="text-gray-600">
                  Describe the music you want and our AI generates a high-quality track in seconds. Your prompt becomes part of the copyright proof.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="w-12 h-12 bg-purple-600 text-white rounded-full flex items-center justify-center flex-shrink-0 text-xl font-bold">
                2
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Edit Manually</h3>
                <p className="text-gray-600">
                  Use professional editing tools to trim, adjust, and refine the music. Every edit is cryptographically signed and recorded as proof of human contribution.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="w-12 h-12 bg-green-600 text-white rounded-full flex items-center justify-center flex-shrink-0 text-xl font-bold">
                3
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Get Copyright Proof</h3>
                <p className="text-gray-600">
                  Receive a cryptographically-signed certificate documenting your human creative input. This serves as legal evidence for copyright claims and royalty collection.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-20 text-center">
          <Card className="max-w-2xl mx-auto bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-0">
            <CardHeader>
              <CardTitle className="text-3xl text-white">Ready to Create?</CardTitle>
              <CardDescription className="text-indigo-100 text-lg">
                Start generating music and building your copyright proof today
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isAuthenticated ? (
                <Link href="/studio">
                  <Button size="lg" variant="secondary" className="text-lg px-8">
                    <Music className="mr-2 h-5 w-5" />
                    Go to Studio
                  </Button>
                </Link>
              ) : (
                <Button
                  size="lg"
                  variant="secondary"
                  className="text-lg px-8"
                  onClick={() => (window.location.href = "/api/oauth/login")}
                >
                  <Sparkles className="mr-2 h-5 w-5" />
                  Sign Up Free
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
