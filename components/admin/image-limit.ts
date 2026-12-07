// Funkcja na Vercelu przyjmuje do 4,5 MB na żądanie — większy plik odbija się
// bez czytelnego powodu, więc mówimy o tym od razu po wybraniu.
const MAX_IMAGE_MB = 4;

export const tooLarge = (file: File) => file.size > MAX_IMAGE_MB * 1024 * 1024;

export const tooLargeMessage = (file: File) =>
  `„${file.name}” ma ${(file.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB, a zdjęcie może mieć najwyżej ${MAX_IMAGE_MB} MB. Zmniejsz je i dodaj ponownie.`;
