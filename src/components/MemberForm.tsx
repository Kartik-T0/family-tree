import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type {
  AddMemberOptions,
  FamilyMember,
  FamilyTreeData,
  Gender,
  RelativeRelation,
} from '../types/family';
import {
  getChildrenOf,
  getParentsOf,
  getSpousesOf,
} from '../utils/relationshipEngine';
import {
  getTodayIsoDate,
  isMemberDeceased,
  normalizeToDdMmYyyy,
  toComparableIsoDate,
  validateSingleDateField,
} from '../utils/validation';
import { Button } from './ui/Button';
import { DateField } from './ui/DateField';
import { Field, TextArea, TextInput } from './ui/Field';
import { PhotoUpload } from './ui/PhotoUpload';
import { SegmentedControl, type SegmentedOption } from './ui/SegmentedControl';
import { Select } from './ui/Select';
import { Toggle } from './ui/Toggle';

export interface MemberFormModalState {
  mode: 'add' | 'edit';
  anchorMember?: FamilyMember | null;
  memberToEdit?: FamilyMember | null;
}

interface MemberFormProps {
  modalState: MemberFormModalState | null;
  treeData: FamilyTreeData;
  onClose: () => void;
  onCreateMember: (
    memberInput: Omit<FamilyMember, 'id'>,
    options?: AddMemberOptions
  ) => void;
  onUpdateMember: (updated: FamilyMember) => void;
  onRequestDeleteMember?: (member: FamilyMember) => void;
}

const RELATION_OPTIONS: SegmentedOption<RelativeRelation>[] = [
  { value: 'parent', label: 'Parent' },
  { value: 'child', label: 'Child' },
  { value: 'spouse', label: 'Spouse' },
];

const GENDER_OPTIONS: SegmentedOption<Gender>[] = [
  {
    value: 'male',
    label: 'Male',
    indicatorClassName: 'border-blue-300 bg-blue-50',
    activeTextClassName: 'font-semibold text-blue-700',
  },
  {
    value: 'female',
    label: 'Female',
    indicatorClassName: 'border-pink-300 bg-pink-50',
    activeTextClassName: 'font-semibold text-pink-700',
  },
];

/**
 * Downscales an uploaded photo file into a clean 256x256 Data URL so saved trees stay compact.
 */
async function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function MemberForm({
  modalState,
  treeData,
  onClose,
  onCreateMember,
  onUpdateMember,
  onRequestDeleteMember,
}: MemberFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const birthInputRef = useRef<HTMLInputElement>(null);
  const deathInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const baseId = useId();

  const [relation, setRelation] = useState<RelativeRelation>('child');
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [isLiving, setIsLiving] = useState(true);
  const [photoUrl, setPhotoUrl] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');

  // Smart relational options
  const [coParentId, setCoParentId] = useState<string>('');
  const [linkExistingParentAsSpouse, setLinkExistingParentAsSpouse] = useState(true);
  const [adoptTargetChildren, setAdoptTargetChildren] = useState(true);

  // Validation errors
  const [nameError, setNameError] = useState('');
  const [birthError, setBirthError] = useState('');
  const [deathError, setDeathError] = useState('');
  const [photoError, setPhotoError] = useState('');

  const anchorMember = modalState?.mode === 'add' ? modalState.anchorMember ?? null : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!modalState) {
      if (dialog.open) dialog.close();
      return;
    }

    setNameError('');
    setBirthError('');
    setDeathError('');
    setPhotoError('');

    if (modalState.mode === 'edit' && modalState.memberToEdit) {
      const m = modalState.memberToEdit;
      setName(m.name);
      setGender(m.gender);
      setBirthDate(m.birthDate ? normalizeToDdMmYyyy(m.birthDate) ?? m.birthDate : '');
      setDeathDate(m.deathDate ? normalizeToDdMmYyyy(m.deathDate) ?? m.deathDate : '');
      setIsLiving(!isMemberDeceased(m));
      setPhotoUrl(m.photoUrl ?? '');
      setAdditionalInfo(m.additionalInfo ?? '');
    } else {
      const anchor = modalState.anchorMember ?? null;
      if (anchor) {
        const spouses = getSpousesOf(anchor.id, treeData.relationships);
        setCoParentId(spouses[0] ?? '');
        if (spouses.length === 0) {
          setRelation('spouse');
          setGender(anchor.gender === 'male' ? 'female' : 'male');
        } else {
          setRelation('child');
          setGender('male');
        }
      } else {
        setRelation('child');
        setGender('male');
        setCoParentId('');
      }
      setName('');
      setBirthDate('');
      setDeathDate('');
      setIsLiving(true);
      setPhotoUrl('');
      setAdditionalInfo('');
      setLinkExistingParentAsSpouse(true);
      setAdoptTargetChildren(true);
    }

    if (!dialog.open) {
      dialog.showModal();
    }
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  }, [modalState, treeData.relationships]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (supportsClosedBy) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  const anchorSpouses = anchorMember
    ? getSpousesOf(anchorMember.id, treeData.relationships)
        .map((id) => treeData.members.find((m) => m.id === id))
        .filter((m): m is FamilyMember => Boolean(m))
    : [];
  const anchorParents = anchorMember
    ? getParentsOf(anchorMember.id, treeData.relationships)
        .map((id) => treeData.members.find((m) => m.id === id))
        .filter((m): m is FamilyMember => Boolean(m))
    : [];
  const anchorSingleParentKids = anchorMember
    ? getChildrenOf(anchorMember.id, treeData.relationships).filter(
        (cid) => getParentsOf(cid, treeData.relationships).length === 1
      )
    : [];

  const handleRelationSelect = (nextRel: RelativeRelation) => {
    setRelation(nextRel);
    if (anchorMember) {
      if (nextRel === 'spouse') {
        setGender(anchorMember.gender === 'male' ? 'female' : 'male');
      } else if (nextRel === 'parent' && anchorParents.length === 1) {
        setGender(anchorParents[0].gender === 'male' ? 'female' : 'male');
      }
    }
  };

  const handlePhotoFile = async (file: File) => {
    const isSupported =
      file.type === 'image/png' ||
      file.type === 'image/jpeg' ||
      /\.(png|jpe?g)$/i.test(file.name);
    if (!isSupported) {
      setPhotoError('Please choose a PNG, JPG, or JPEG image.');
      return;
    }
    try {
      setPhotoError('');
      const resized = await resizeImageFile(file);
      setPhotoUrl(resized);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setNameError('Please enter the family member’s full name.');
      nameInputRef.current?.focus();
      return;
    }

    const birthCheck = validateSingleDateField(birthDate, 'Date of birth');
    if (birthCheck.error) {
      setBirthError(birthCheck.error);
      birthInputRef.current?.focus();
      return;
    }

    const deathCheck = isLiving
      ? { normalized: '', error: null as string | null }
      : validateSingleDateField(deathDate, 'Date of death');
    if (deathCheck.error) {
      setDeathError(deathCheck.error);
      deathInputRef.current?.focus();
      return;
    }

    const normBirth = birthCheck.normalized;
    const normDeath = deathCheck.normalized;

    if (
      normBirth &&
      normDeath &&
      toComparableIsoDate(normBirth) > toComparableIsoDate(normDeath)
    ) {
      setDeathError('Date of death cannot be earlier than date of birth.');
      deathInputRef.current?.focus();
      return;
    }

    // Genealogical chronology guard: a parent cannot be born on or after their child
    if (normBirth) {
      const candidateBirthIso = toComparableIsoDate(normBirth);

      if (modalState?.mode === 'edit' && modalState.memberToEdit) {
        const editId = modalState.memberToEdit.id;
        const parentMembers = getParentsOf(editId, treeData.relationships)
          .map((id) => treeData.members.find((m) => m.id === id))
          .filter((m): m is FamilyMember => Boolean(m?.birthDate));
        for (const p of parentMembers) {
          if (candidateBirthIso <= toComparableIsoDate(p.birthDate)) {
            setBirthError(`Must be later than parent ${p.name}’s birth date (${p.birthDate}).`);
            birthInputRef.current?.focus();
            return;
          }
        }

        const childMembers = getChildrenOf(editId, treeData.relationships)
          .map((id) => treeData.members.find((m) => m.id === id))
          .filter((m): m is FamilyMember => Boolean(m?.birthDate));
        for (const c of childMembers) {
          if (candidateBirthIso >= toComparableIsoDate(c.birthDate)) {
            setBirthError(`Must be earlier than child ${c.name}’s birth date (${c.birthDate}).`);
            birthInputRef.current?.focus();
            return;
          }
        }
      } else if (anchorMember) {
        if (relation === 'parent' && anchorMember.birthDate) {
          if (candidateBirthIso >= toComparableIsoDate(anchorMember.birthDate)) {
            setBirthError(
              `Parent’s birth date must be earlier than ${anchorMember.name}’s (${anchorMember.birthDate}).`
            );
            birthInputRef.current?.focus();
            return;
          }
        } else if (relation === 'child') {
          if (
            anchorMember.birthDate &&
            candidateBirthIso <= toComparableIsoDate(anchorMember.birthDate)
          ) {
            setBirthError(
              `Child’s birth date must be later than ${anchorMember.name}’s (${anchorMember.birthDate}).`
            );
            birthInputRef.current?.focus();
            return;
          }
          const coParent = coParentId
            ? treeData.members.find((m) => m.id === coParentId)
            : null;
          if (coParent?.birthDate && candidateBirthIso <= toComparableIsoDate(coParent.birthDate)) {
            setBirthError(
              `Child’s birth date must be later than ${coParent.name}’s (${coParent.birthDate}).`
            );
            birthInputRef.current?.focus();
            return;
          }
        }
      }
    }

    const cleanFields = {
      name: trimmedName,
      gender,
      ...(normBirth ? { birthDate: normBirth } : {}),
      ...(!isLiving ? { isDeceased: true } : {}),
      ...(!isLiving && normDeath ? { deathDate: normDeath } : {}),
      ...(photoUrl.trim() ? { photoUrl: photoUrl.trim() } : {}),
      ...(additionalInfo.trim() ? { additionalInfo: additionalInfo.trim() } : {}),
    };

    if (modalState?.mode === 'edit' && modalState.memberToEdit) {
      onUpdateMember({
        id: modalState.memberToEdit.id,
        ...cleanFields,
      });
    } else {
      onCreateMember(
        cleanFields,
        anchorMember
          ? {
              targetMemberId: anchorMember.id,
              relation,
              coParentId: coParentId || null,
              linkExistingParentAsSpouse,
              adoptTargetChildren,
            }
          : undefined
      );
    }

    dialogRef.current?.close();
  };

  const isEdit = modalState?.mode === 'edit';
  const todayIso = getTodayIsoDate();
  const birthIsoValue = normalizeToDdMmYyyy(birthDate) ? toComparableIsoDate(birthDate) : '';
  const deathIsoValue = normalizeToDdMmYyyy(deathDate) ? toComparableIsoDate(deathDate) : '';
  const maxBirthIso = deathIsoValue && deathIsoValue < todayIso ? deathIsoValue : todayIso;
  const minDeathIso = birthIsoValue && birthIsoValue <= todayIso ? birthIsoValue : undefined;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-canvas-border bg-canvas p-0 text-ink shadow-floating"
    >
      <div className="flex max-h-[85dvh] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-canvas-border px-6 py-4">
          <div>
            <h1 id={titleId} className="font-serif text-xl font-medium tracking-tight text-ink">
              {isEdit ? 'Edit Member' : 'Add Member'}
            </h1>
            {!isEdit && anchorMember && (
              <p className="mt-0.5 text-xs text-ink-subtle">Relative of {anchorMember.name}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => dialogRef.current?.close()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-all duration-200 hover:bg-canvas-subtle hover:text-ink active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-5 pt-5">
            {/* Relationship: Parent | Child | Spouse */}
            {!isEdit && anchorMember && (
              <div className="space-y-3 rounded-xl border border-canvas-border bg-white/80 p-4">
                <Field
                  label={
                    <>
                      Relationship to <span className="text-union-deep">{anchorMember.name}</span>
                    </>
                  }
                >
                  <SegmentedControl
                    ariaLabel={`Relationship to ${anchorMember.name}`}
                    options={RELATION_OPTIONS}
                    value={relation}
                    onChange={handleRelationSelect}
                  />
                </Field>

                {/* Co-parent choice only matters when the member has more than one spouse */}
                {relation === 'child' && anchorSpouses.length > 1 && (
                  <Field label="Other parent">
                    <Select
                      ariaLabel="Other parent"
                      value={coParentId}
                      onChange={setCoParentId}
                      options={anchorSpouses.map((sp) => ({
                        value: sp.id,
                        label: `${sp.name} (Spouse)`,
                      }))}
                    />
                  </Field>
                )}

                {relation === 'parent' && anchorParents.length === 1 && (
                  <Toggle
                    checked={linkExistingParentAsSpouse}
                    onChange={setLinkExistingParentAsSpouse}
                    label={`Merge as spouse of ${anchorParents[0].name}`}
                  />
                )}

                {relation === 'spouse' && anchorSingleParentKids.length > 0 && (
                  <Toggle
                    checked={adoptTargetChildren}
                    onChange={setAdoptTargetChildren}
                    label={`Also parent of ${anchorMember.name}’s children`}
                  />
                )}
              </div>
            )}

            {/* Full name */}
            <Field
              label="Full Name"
              htmlFor={`${baseId}-name`}
              required
              error={nameError}
              errorId={`${baseId}-name-err`}
            >
              <TextInput
                ref={nameInputRef}
                id={`${baseId}-name`}
                name="name"
                required
                autoComplete="name"
                placeholder="e.g. Eleanor Vance"
                value={name}
                hasError={Boolean(nameError)}
                aria-invalid={nameError ? 'true' : undefined}
                aria-describedby={nameError ? `${baseId}-name-err` : undefined}
                onChange={(e) => {
                  const formatted = e.target.value.replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
                  setName(formatted);
                  if (nameError && formatted.trim()) setNameError('');
                }}
                onBlur={() => {
                  if (name && !name.trim()) {
                    setNameError('Please enter the family member’s full name.');
                  }
                }}
              />
            </Field>

            {/* Gender + Date of birth */}
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              <Field label="Gender" required>
                <SegmentedControl
                  ariaLabel="Gender"
                  options={GENDER_OPTIONS}
                  value={gender}
                  onChange={setGender}
                />
              </Field>

              <Field
                label="Date of Birth"
                htmlFor={`${baseId}-birth`}
                hint="(dd/mm/yyyy)"
                error={birthError}
                errorId={`${baseId}-birth-err`}
              >
                <DateField
                  id={`${baseId}-birth`}
                  inputRef={birthInputRef}
                  value={birthDate}
                  error={birthError}
                  errorId={`${baseId}-birth-err`}
                  maxIso={maxBirthIso}
                  align="right"
                  calendarLabel="Pick birth date from calendar"
                  onChange={(v) => {
                    setBirthDate(v);
                    if (birthError) setBirthError('');
                    if (deathError) setDeathError('');
                  }}
                  onPick={(v) => {
                    setBirthDate(v);
                    setBirthError('');
                    setDeathError('');
                  }}
                  onBlur={() => {
                    if (!birthDate.trim()) return;
                    const check = validateSingleDateField(birthDate, 'Date of birth');
                    if (check.error) {
                      setBirthError(check.error);
                    } else {
                      setBirthDate(check.normalized);
                      const normD = normalizeToDdMmYyyy(deathDate);
                      if (
                        normD &&
                        toComparableIsoDate(check.normalized) > toComparableIsoDate(normD)
                      ) {
                        setDeathError('Date of death cannot be earlier than date of birth.');
                      }
                    }
                  }}
                />
              </Field>
            </div>

            {/* Living / deceased */}
            <Toggle
              checked={isLiving}
              onChange={(next) => {
                setIsLiving(next);
                if (next) setDeathError('');
              }}
              label="Living"
              stateLabel={isLiving ? 'Living' : 'Deceased'}
            />

            {/* Optional date of death */}
            <AnimatePresence initial={false}>
              {!isLiving && (
                <motion.div
                  key="death"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: 'easeInOut' }}
                >
                  <Field
                    label="Date of Death"
                    htmlFor={`${baseId}-death`}
                    hint="(optional, dd/mm/yyyy)"
                    error={deathError}
                    errorId={`${baseId}-death-err`}
                  >
                    <DateField
                      id={`${baseId}-death`}
                      inputRef={deathInputRef}
                      value={deathDate}
                      error={deathError}
                      errorId={`${baseId}-death-err`}
                      minIso={minDeathIso}
                      maxIso={todayIso}
                      calendarLabel="Pick death date from calendar"
                      onChange={(v) => {
                        setDeathDate(v);
                        if (deathError) setDeathError('');
                      }}
                      onPick={(v) => {
                        setDeathDate(v);
                        const normB = normalizeToDdMmYyyy(birthDate);
                        if (normB && toComparableIsoDate(normB) > toComparableIsoDate(v)) {
                          setDeathError('Date of death cannot be earlier than date of birth.');
                        } else {
                          setDeathError('');
                        }
                      }}
                      onBlur={() => {
                        if (!deathDate.trim()) return;
                        const check = validateSingleDateField(deathDate, 'Date of death');
                        if (check.error) {
                          setDeathError(check.error);
                          return;
                        }
                        setDeathDate(check.normalized);
                        const normB = normalizeToDdMmYyyy(birthDate);
                        if (
                          normB &&
                          toComparableIsoDate(normB) > toComparableIsoDate(check.normalized)
                        ) {
                          setDeathError('Date of death cannot be earlier than date of birth.');
                        }
                      }}
                    />
                  </Field>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Photo */}
            <PhotoUpload
              label="Photo (optional)"
              photoUrl={photoUrl}
              error={photoError}
              onSelectFile={handlePhotoFile}
              onRemove={() => setPhotoUrl('')}
            />

            {/* Notes */}
            <Field label="Notes" htmlFor={`${baseId}-bio`} optional>
              <TextArea
                id={`${baseId}-bio`}
                name="additionalInfo"
                placeholder="Birthplace, job, or a quick note..."
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
              />
            </Field>
          </div>

          {/* Footer actions */}
          <div className="flex shrink-0 items-center justify-between gap-2.5 border-t border-canvas-border bg-canvas px-6 py-4">
            <div>
              {isEdit && modalState?.memberToEdit && onRequestDeleteMember && (
                <Button
                  variant="dangerGhost"
                  onClick={() => {
                    const target = modalState.memberToEdit!;
                    dialogRef.current?.close();
                    onRequestDeleteMember(target);
                  }}
                >
                  Delete
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => dialogRef.current?.close()}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {isEdit ? 'Save' : 'Add Member'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
