import { 
  updateProfile,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { storage } from '../configs/firebase';
import { message } from 'antd';

export const profileService = {
  // Update profile information
  updateProfileInfo: async (user: User, data: { displayName?: string; photoURL?: string }) => {
    try {
      await updateProfile(user, data);
      message.success('Profile updated successfully');
      return true;
    } catch (error) {
      console.error('Error updating profile:', error);
      message.error('Failed to update profile');
      return false;
    }
  },

  // Upload profile photo
  uploadProfilePhoto: async (user: User, file: File) => {
    try {
      const photoRef = ref(storage, `profile-photos/${user.uid}`);
      await uploadBytes(photoRef, file);
      const photoURL = await getDownloadURL(photoRef);
      await updateProfile(user, { photoURL });
      message.success('Profile photo updated successfully');
      return photoURL;
    } catch (error) {
      console.error('Error uploading photo:', error);
      message.error('Failed to upload photo');
      return null;
    }
  },

  // Change password
  changePassword: async (user: User, currentPassword: string, newPassword: string) => {
    try {
      if (!user.email) throw new Error('No email associated with user');
      
      // Re-authenticate user
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      
      // Update password
      await updatePassword(user, newPassword);
      message.success('Password updated successfully');
      return true;
    } catch (error) {
      console.error('Error changing password:', error);
      message.error('Failed to change password');
      return false;
    }
  },

  // Enable MFA
  enableMFA: async (user: User, phoneNumber: string) => {
    try {
      const multiFactorAuth = multiFactor(user);
      const session = await multiFactorAuth.getSession();

      // Start phone verification
      const phoneAuthProvider = new PhoneAuthProvider(user.auth);
      const verificationId = await phoneAuthProvider.verifyPhoneNumber(
        phoneNumber,
        session
      );

      return verificationId;
    } catch (error) {
      console.error('Error enabling MFA:', error);
      message.error('Failed to enable MFA');
      return null;
    }
  },

  // Complete MFA enrollment
  completeMFAEnrollment: async (user: User, verificationId: string, verificationCode: string) => {
    try {
      const multiFactorAuth = multiFactor(user);
      const cred = PhoneAuthProvider.credential(verificationId, verificationCode);
      const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(cred);
      
      await multiFactorAuth.enroll(multiFactorAssertion, 'Phone Number');
      message.success('MFA enabled successfully');
      return true;
    } catch (error) {
      console.error('Error completing MFA enrollment:', error);
      message.error('Failed to complete MFA enrollment');
      return false;
    }
  }
};