import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

// Rückgabe beim Auswählen – lokale URI für Vorschau + base64 für späteren Upload
export interface PickedImage {
  uri: string;      // Lokale URI – nur für die Vorschau
  base64: string;   // Base64 Daten – werden beim Speichern hochgeladen
}

export const useImageUpload = () => {
  const [uploading, setUploading] = useState(false);

  // Bild auswählen – lädt NICHT hoch, gibt nur lokale Daten zurück
  const pickImage = async (): Promise<PickedImage | null> => {
    try {
      // Berechtigung anfragen
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Bitte erlaube den Zugriff auf deine Fotos');
        return null;
      }

      // Bild auswählen
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],   // Seitenverhältnis für Rezeptbilder
        quality: 0.3,     // Aggressive Kompression für kleinere File-Size
        base64: true,     // Base64 direkt vom ImagePicker
      });

      if (result.canceled) return null;

      const image = result.assets[0];
      if (!image.base64) return null;

      // Größen-Check: Base64 sollte nicht > 5MB sein
      const base64Length = image.base64.length * 0.75; // Ungefähre Byte-Größe
      if (base64Length > 5 * 1024 * 1024) {
        console.warn('Image zu groß, versuche nochmal mit weniger Qualität');
        return null;
      }

      // Nur lokale Daten zurückgeben – noch kein Upload
      return { uri: image.uri, base64: image.base64 };
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  // Bild hochladen – mit der echten recipe.id, direkt unter richtigem Namen
  const uploadImage = async (recipeId: string, base64: string): Promise<string | null> => {
    try {
      setUploading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Dateiname direkt mit echter recipe.id – kein temp, kein move
      const fileName = `${user.id}/${recipeId}.jpg`;

      // Base64 zu Uint8Array konvertieren – zuverlässig in React Native
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Zu Supabase Storage hochladen
      const { error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(fileName, bytes, {
          contentType: 'image/jpeg',
          upsert: true, // Überschreiben wenn schon vorhanden
        });

      if (uploadError) throw uploadError;

      // Öffentliche URL zurückgeben
      const { data: { publicUrl } } = supabase.storage
        .from('recipe-images')
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (err) {
      console.error(err);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { pickImage, uploadImage, uploading };
};