import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text } from "react-native";
import { Button, errorNotice, type FormNotice, FormBody, Notice, TextField } from "@/components/form";
import { Message } from "@/components/message";
import { useColors } from "@/constants/theme";
import { type DebtorSummary, useDebtors, useDeleteDebtor, useRenameDebtor } from "@/lib/debts";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/store-data";

export default function EditDebtor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: debtors, isLoading } = useDebtors();
  const debtor = debtors?.find((candidate) => candidate.id === id);

  if (debtor) return <DebtorForm key={debtor.id} debtor={debtor} />;
  if (isLoading) return <Message loading />;
  return <Message title="Person not found" text="They may have been deleted on another phone." />;
}

/** Rename a person, or delete them with their whole history. */
function DebtorForm({ debtor }: { debtor: DebtorSummary }) {
  const colors = useColors();
  const rename = useRenameDebtor(debtor.id);
  const remove = useDeleteDebtor(debtor.id);
  const [name, setName] = useState(debtor.name);
  const [notice, setNotice] = useState<FormNotice | null>(null);

  const setError = (text: string) => setNotice(errorNotice(text));

  async function handleSave() {
    if (rename.isPending) return;
    if (!name.trim()) return setError("Enter the person's name.");
    try {
      await rename.mutateAsync(name.trim());
      router.back();
    } catch (saveError) {
      setError(errorMessage(saveError));
    }
  }

  function handleDelete() {
    const warning =
      debtor.balance > 0
        ? `They still owe ${formatPrice(debtor.balance)}. All their items and payments will be deleted too.`
        : "All their items and payments will be deleted too.";
    Alert.alert(`Delete ${debtor.name}?`, warning, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await remove.mutateAsync();
            // Close this screen and leave the deleted person's page, back to the list.
            router.dismissTo("/debts");
          } catch (deleteError) {
            setError(errorMessage(deleteError));
          }
        },
      },
    ]);
  }

  return (
    <FormBody>
      <Notice notice={notice} />
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoCorrect={false}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        Each name can only be used once. If two people share a name, add a nickname, like &quot;Nena (kanto)&quot;.
      </Text>
      <Button title="Save name" onPress={handleSave} loading={rename.isPending} />
      <Button title="Delete person" variant="danger" onPress={handleDelete} loading={remove.isPending} />
    </FormBody>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 13, marginTop: -8 },
});
