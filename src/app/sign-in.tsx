import { router } from "expo-router";
import { useState } from "react";
import { Button, ErrorText, FormScreen, TextField } from "@/components/form";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error } = await authClient.signIn.email({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      setError(authErrorMessage(error));
      return;
    }
    router.replace("/");
  }

  return (
    <FormScreen title="SariLook" subtitle="Log in to your store">
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
      />
      <ErrorText message={error} />
      <Button title="Log in" onPress={handleSignIn} loading={loading} />
      <Button title="New store? Create an account" variant="plain" onPress={() => router.replace("/sign-up")} />
    </FormScreen>
  );
}
