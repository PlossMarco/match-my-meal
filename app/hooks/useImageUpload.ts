import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

export const useImageUpload = () => {
  const [uploading, setUploading] = useState(false);

  // Bild aus Galerie auswählen und hochladen
  const pickAndUploadImage = async (recipeId: string): Promise<string | null> => {
    try {
      // Berechtigung anfragen
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Bitte erlaube den Zugriff auf deine Fotos');
        return null;
      }

      // Bild auswählen
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],  // Seitenverhältnis für Rezeptbilder
        quality: 0.8,    // Komprimierung für kleinere Dateigröße
      });

      if (result.canceled) return null;

      setUploading(true);

      const image = result.assets[0];
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Bild als Blob laden
      const response = await fetch(image.uri);
      const blob = await response.blob();

      // Dateiname: user_id/recipe_id.jpg
      const fileName = `${user.id}/${recipeId}.jpg`;

      // Zu Supabase Storage hochladen
      const { error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(fileName, blob, { upsert: true }); // upsert = überschreiben wenn schon vorhanden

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

  return { pickAndUploadImage, uploading };
};