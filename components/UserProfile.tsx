import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useData } from './DataContext';
import { UserIcon, MailIcon, LockIcon, SaveIcon, EyeIcon, EyeOffIcon } from './Icons';

export default function UserProfile() {
  const { currentUser } = useData();
  const _updateUser = useData().updateUser;
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Update form data when currentUser changes
  useEffect(() => {
    if (currentUser) {
      setFormData(prev => ({
        ...prev,
        name: currentUser.name || '',
        email: currentUser.email || ''
      }));
    }
  }, [currentUser]);

  const handleSave = () => {
    // Validate passwords if changing
    if (formData.newPassword || formData.confirmPassword || formData.currentPassword) {
      if (!formData.currentPassword) {
        toast.error('Please enter your current password');
        return;
      }
      if (formData.newPassword !== formData.confirmPassword) {
        toast.error('New passwords do not match');
        return;
      }
      if (formData.newPassword.length < 6) {
        toast.error('Password must be at least 6 characters');
        return;
      }
    }

    // In production, this would call an API
    toast.success('Profile updated successfully!');
  };

  return (
    <div className="page-container">
      <div className="page-content">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">
              <UserIcon size={28} color="var(--color-primary)" />
              My Profile
            </h1>
            <p className="page-subtitle">Manage your personal information and password</p>
          </div>
        </div>

        {/* Profile Avatar Section */}
        <div className="profile-card-modern">
          <div className="profile-avatar-large">
            {currentUser ? (currentUser.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || currentUser.email[0].toUpperCase()) : 'U'}
          </div>
          <div className="profile-info">
            <h3 className="profile-name">{currentUser?.name || 'User'}</h3>
            <p className="profile-role">{currentUser?.role || 'User'}</p>
          </div>
        </div>

        {/* Personal Information Section */}
        <div className="profile-section">
          <div className="profile-section-header">
            <h2 className="profile-section-title">Personal Information</h2>
            <p className="profile-section-subtitle">Update your personal details</p>
          </div>
          
          <div className="profile-form-grid">
            <div className="profile-form-field">
              <label className="profile-label">
                <UserIcon size={16} color="var(--color-text-muted)" />
                Full Name
              </label>
              <input
                type="text"
                className="profile-input"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter your full name"
              />
            </div>

            <div className="profile-form-field">
              <label className="profile-label">
                <MailIcon size={16} color="var(--color-text-muted)" />
                Email Address
              </label>
              <input
                type="email"
                className="profile-input"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Enter your email address"
              />
            </div>
          </div>
        </div>

        {/* Change Password Section */}
        <div className="profile-section">
          <div className="profile-section-header">
            <h2 className="profile-section-title">Change Password</h2>
            <p className="profile-section-subtitle">Update your password to keep your account secure</p>
          </div>
          
          <div className="profile-password-note">
            <LockIcon size={16} color="var(--color-text-disabled)" />
            Leave password fields blank to keep your current password
          </div>

          <div className="profile-form-grid">
            <div className="profile-form-field profile-form-field-full">
              <label className="profile-label">
                <LockIcon size={16} color="var(--color-text-muted)" />
                Current Password
              </label>
              <div className="profile-password-wrapper">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  className="profile-input profile-input-password"
                  value={formData.currentPassword}
                  onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                  placeholder="Enter your current password"
                />
                <button
                  type="button"
                  className="profile-password-toggle"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
                </button>
              </div>
            </div>

            <div className="profile-form-field">
              <label className="profile-label">
                <LockIcon size={16} color="var(--color-text-muted)" />
                New Password
              </label>
              <div className="profile-password-wrapper">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  className="profile-input profile-input-password"
                  value={formData.newPassword}
                  onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                  placeholder="Min. 6 characters"
                />
                <button
                  type="button"
                  className="profile-password-toggle"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
                </button>
              </div>
            </div>

            <div className="profile-form-field">
              <label className="profile-label">
                <LockIcon size={16} color="var(--color-text-muted)" />
                Confirm New Password
              </label>
              <div className="profile-password-wrapper">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="profile-input profile-input-password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="Re-enter new password"
                />
                <button
                  type="button"
                  className="profile-password-toggle"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="profile-actions">
          <button className="btn btn-primary" onClick={handleSave}>
            <SaveIcon size={18} />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
