const URL_ONLY_PATTERN = /^(https?:\/\/|www\.)\S+$/i;

export const isUrlOnlyText = (text: string): boolean => URL_ONLY_PATTERN.test(text.trim());

export const validateRecipeContent = (params: {
  title: string;
  description: string;
  ingredientCount: number;
  stepCount: number;
}): string | null => {
  const { title, description, ingredientCount, stepCount } = params;
  if (isUrlOnlyText(title)) return 'Der Titel darf nicht nur aus einem Link bestehen';
  if (description.trim() && isUrlOnlyText(description)) return 'Die Beschreibung darf nicht nur aus einem Link bestehen';
  if (ingredientCount === 0) return 'Bitte mindestens eine Zutat angeben';
  if (stepCount === 0) return 'Bitte mindestens einen Kochschritt angeben';
  return null;
};
