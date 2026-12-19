import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, Plus, Trash2, KeyRound, MapPin } from 'lucide-react';
import { authApi } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../api/axiosInstance';
import Loader from '../../components/common/Loader';

export default function ProfilePage() {
  const { updateUserState } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'Pakistan',
    isDefault: false,
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data } = await authApi.getProfile();
        const u = data.data.user;
        setProfileForm({
          name: u.name || '',
          email: u.email || '',
          phone: u.phone || '',
        });
        setAddresses(u.addresses || []);
        updateUserState(u);
      } catch {
        toast.error('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await authApi.updateProfile({
        name: profileForm.name,
        phone: profileForm.phone,
      });
      updateUserState(data.data.user);
      toast.success('Profile & contact details updated');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setSavingPw(true);
    try {
      await authApi.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success('Password updated and confirmation email sent');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update password'));
    } finally {
      setSavingPw(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const { data } = await authApi.addAddress(addrForm);
      setAddresses(data.data.addresses);
      setShowAddrForm(false);
      setAddrForm({
        label: 'Home',
        fullName: '',
        phone: '',
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'Pakistan',
        isDefault: false,
      });
      toast.success('Address added');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to add address'));
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const { data } = await authApi.deleteAddress(addressId);
      setAddresses(data.data.addresses);
      toast.success('Address deleted');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to delete address'));
    }
  };

  if (loading) return <Loader text="Loading profile..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Contact Details</h1>
        <p className="mt-1 text-sm text-slate-500">
          Update your personal details, shipping addresses, and account password
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="card space-y-4 p-6">
          <h2 className="text-base font-bold text-slate-900">Personal &amp; Contact Information</h2>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email Address</label>
            <input
              type="email"
              disabled
              value={profileForm.email}
              className="input-field bg-slate-100 text-slate-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Contact Phone</label>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="+92 300 1234567"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={savingProfile} className="btn-primary">
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Change Password Form */}
        <form onSubmit={handleChangePassword} className="card space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-blue-600" />
            Change Password
          </h2>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={savingPw} className="btn-secondary">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Saved Addresses */}
      <div className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-blue-600" />
            Saved Shipping Addresses
          </h2>
          <button
            type="button"
            onClick={() => setShowAddrForm((prev) => !prev)}
            className="btn-secondary"
          >
            <Plus className="h-4 w-4" />
            {showAddrForm ? 'Close' : 'Add Address'}
          </button>
        </div>

        {showAddrForm && (
          <form
            onSubmit={handleAddAddress}
            className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
          >
            <input
              type="text"
              placeholder="Label (e.g. Home, Office)"
              value={addrForm.label}
              onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              placeholder="Recipient Full Name"
              value={addrForm.fullName}
              onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              placeholder="Contact Phone"
              value={addrForm.phone}
              onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              placeholder="Street Address"
              value={addrForm.street}
              onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              placeholder="City"
              value={addrForm.city}
              onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              placeholder="Postal Code"
              value={addrForm.postalCode}
              onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              placeholder="State / Province"
              value={addrForm.state}
              onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              placeholder="Country"
              value={addrForm.country}
              onChange={(e) => setAddrForm({ ...addrForm, country: e.target.value })}
              className="input-field"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={addrForm.isDefault}
                onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
              />
              Set as default shipping address
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">
                Save Address
              </button>
            </div>
          </form>
        )}

        {addresses.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No saved shipping addresses yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr._id}
                className="flex items-start justify-between rounded-lg border border-slate-200 p-4 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-slate-700">{addr.fullName}</p>
                  <p className="text-slate-500">{addr.phone}</p>
                  <p className="text-slate-500">
                    {addr.street}, {addr.city} {addr.postalCode}, {addr.country}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr._id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete address"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
