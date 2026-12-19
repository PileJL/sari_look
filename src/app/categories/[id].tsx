import { useLocalSearchParams } from "expo-router";
import { CategoryForm } from "@/components/category-form";
import { Message } from "@/components/message";
import { useCategories } from "@/lib/store-data";

export default function EditCategory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: categories, isLoading } = useCategories();
  const category = categories?.find((candidate) => candidate.id === id);

  if (category) return <CategoryForm key={category.id} category={category} />;
  if (isLoading) return <Message loading />;
  return <Message title="Category not found" text="It may have been deleted on another phone." />;
}
