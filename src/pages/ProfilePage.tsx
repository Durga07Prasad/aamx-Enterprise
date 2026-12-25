import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, BadgeCheck, Lock, Pencil, Save, X } from 'lucide-react';
import { useAuth, useUser } from '../auth/AuthContext';
import { AuthError } from '../auth/authService';
import { ROLE_HOME, ROLE_META } from '../auth/roles';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { Field, TextInput } from '../components/ui/form';
import { PageHeader } from '../components/ui/layout';
import { useToast } from '../components/ui/Toast';
import { RoleBadge } from '../components/layout/TopBar';
import { initials } from '../lib/format';
import { fadeUp, stagger } from '../lib/motion';
import { isMobile, required } from '../lib/validate';

export default function ProfilePage() {
  const user = useUser();
  const { updateProfile } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [mobile, setMobile] = useState(user.mobile);
  const [errors, setErrors] = useState<{ name?: string; mobile?: string }>({});
  const [saving, setSaving] = useState(false);

  const cancel = () => {
    setEditing(false);
    setName(user.name);
    setMobile(user.mobile);
    setErrors({});
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!required(name)) found.name = 'Enter your full name.';
    if (!isMobile(mobile)) found.mobile = 'Enter a 10-digit Indian mobile number.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), mobile: mobile.trim() });
      toast({ title: 'Profile updated' });
      setEditing(false);
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not save',
        description: err instanceof AuthError && err.detail ? err.detail : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <motion.div variants={fadeUp} className="mb-5">
        <AamwalaButton to={ROLE_HOME[user.role]} variant="ghost" size="sm" icon={<ArrowLeft className="size-4" />}>
          Back to dashboard
        </AamwalaButton>
      </motion.div>
      <PageHeader title="My Profile" description="View and manage your personal account information." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        <motion.section variants={fadeUp} className="glass flex flex-col items-center self-start rounded-[28px] p-8 text-center">
          <div className="relative">
            <span className="grid size-24 place-items-center rounded-full bg-leaf font-display text-[40px] font-semibold text-cream ring-4 ring-gold/50 ring-offset-4 ring-offset-cream">
              {initials(user.name)}
            </span>
            <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full border-2 border-cream bg-saffron text-ink">
              <BadgeCheck className="size-4" />
            </span>
          </div>
          <h2 className="mt-5 font-display text-[24px] font-semibold text-ink">{user.name}</h2>
          <div className="mt-2">
            <RoleBadge />
          </div>
          <p className="mt-3 text-[13px] font-bold tabular text-ink-soft">Employee ID · {user.employeeId}</p>
          {!editing && (
            <div className="mt-6">
              <AamwalaButton variant="gold" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                Edit profile
              </AamwalaButton>
            </div>
          )}
        </motion.section>

        <motion.section variants={fadeUp} className="glass rounded-[28px] p-7 sm:p-9">
          <h2 className="mb-6 font-display text-[22px] font-semibold text-ink">Personal information</h2>
          <form onSubmit={onSubmit} noValidate className="space-y-5">
            <Field id="profile-name" label="Full name" error={errors.name}>
              <TextInput id="profile-name" value={name} readOnly={!editing} invalid={!!errors.name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
            <Field id="profile-email" label="Email address" hint="Your registered email address can’t be changed.">
              <TextInput id="profile-email" value={user.email} readOnly hasHint suffix={<Lock className="size-4" aria-label="Locked" />} />
            </Field>
            <Field id="profile-mobile" label="Mobile number" error={errors.mobile}>
              <TextInput id="profile-mobile" type="tel" value={mobile} readOnly={!editing} invalid={!!errors.mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" />
            </Field>
            <Field id="profile-role" label="Role">
              <TextInput id="profile-role" value={ROLE_META[user.role].label} readOnly />
            </Field>
            <AnimatePresence initial={false}>
              {editing && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5"
                >
                  <AamwalaButton variant="ghost" icon={<X className="size-4" />} onClick={cancel}>
                    Cancel
                  </AamwalaButton>
                  <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
                    Save changes
                  </AamwalaButton>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </motion.section>
      </div>
    </motion.div>
  );
}
