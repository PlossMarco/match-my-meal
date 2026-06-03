import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../lib/supabase';

export const useImageUpload = () => {
  const [uploading, setUploading] = useState(false);

  const pickAndUploadImage = async (recipeId: string): Promise<string | null> => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Bitte erlaube den Zugriff auf deine Fotos');
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5,
        base64: true, // Base64 direkt vom ImagePicker
      });

      if (result.canceled) return null;

      setUploading(true);

      const image = result.assets[0];
      console.log('LOG 1: Bild ausgewählt, base64 vorhanden?', !!image.base64);
      if (!image.base64) return null;

      const { data: { user } } = await supabase.auth.getUser();
      console.log('LOG 2: User?', user?.id);
      if (!user) return null;

      const fileName = `${user.id}/${recipeId}.jpg`;
      console.log('LOG 3: fileName', fileName);

      const base64Data = image.base64;
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      console.log('LOG 4: bytes Länge', bytes.length);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(fileName, bytes, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      console.log('LOG 5: upload fertig, error?', uploadError, 'data?', uploadData);

      if (uploadError) throw uploadError;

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