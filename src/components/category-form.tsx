import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { Button, ErrorText, FormBody, TextField } from "@/components/form";
import { errorMessage } from "@/lib/errors";
import { type Category, useDeleteCategory, useSaveCategory } from "@/lib/store-data";

export function CategoryForm({ category }: { category?: Category }) {
  const save = useSaveCategory(category?.id);
  const remove = useDeleteCategory(category?.id ?? "");
  const [name, setName] = useState(category?.name ?? "");
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (save.isPending) return;
    if (!name.trim()) return setError("Enter the category name.");
    setError(null);
    try {
      await save.mutateAsync(name);
      router.back();
    } catch (saveError) {
      setError(errorMessage(saveError));
    }
  }

  function handleDelete() {
    if (!category) return;
    Alert.alert(
      "Delete category?",
      `Items in "${category.name}" won't be deleted. They'll move to "No category".`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await remove.mutateAsync();
              router.back();
            } catch (deleteError) {
              setError(errorMessage(deleteError));
            }
          },
        },
      ],
    );
  }

  return (
    <FormBody>
      <TextField
        label="Category name"
        value={name}
        onChangeText={setName}
        placeholder="Drinks, Snacks, Yelo…"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <ErrorText message={error} />
      <Button title={category ? "Save" : "Add category"} onPress={handleSave} loading={save.isPending} />
      {category ? (
        <Button title="Delete category" variant="danger" onPress={handleDelete} loading={remove.isPending} />
      ) : null}
    </FormBody>
  );
}
