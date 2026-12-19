import { router } from "expo-router";
import { useState } from "react";
import { Button, ErrorText, FormScreen, TextField } from "@/components/form";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export default function SignUp() {
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    if (!storeName.trim() || !email.trim() || !password) {
      setError("Fill in all the fields.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error } = await authClient.signUp.email({
      name: storeName.trim(),
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      setError(authErrorMessage(error));
      return;
    }
    router.replace("/");
  }

  return (
    <FormScreen
      title="Create your store"
      subtitle="One account per store. Share the login with everyone who tends the store."
    >
      <TextField label="Store name" value={storeName} onChangeText={setStoreName} placeholder="Tindahan ni Aling Nena" />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="At least 8 characters"
      />
      <TextField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSignUp}
      />
      <ErrorText message={error} />
      <Button title="Create store" onPress={handleSignUp} loading={loading} />
      <Button title="Already have an account? Log in" variant="plain" onPress={() => router.replace("/sign-in")} />
    </FormScreen>
  );
}
