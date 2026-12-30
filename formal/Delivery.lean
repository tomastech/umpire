import Std

namespace Delivery

-- merge_queue.observe and rollout_evidence.observe recheck earlier successful
-- observations. Each fact models the full compared record, including attempt ID.
structure Sample where
  first : Nat
  last : Nat
  read : Nat → Nat
  valid : Nat → Bool

def confirmed (s : Sample) : Bool :=
  s.valid (s.read s.first) && s.read s.first == s.read s.last

theorem confirmedAtReadback (samples : List Sample)
    (ok : samples.all confirmed = true) :
    ∀ s ∈ samples, s.valid (s.read s.last) = true := by
  intro s member
  have h := List.all_eq_true.mp ok s member
  simp [confirmed] at h
  rw [← h.2]
  exact h.1

-- Simultaneous success additionally requires a shared instant and no change
-- followed by a return to the identical observation between reads.
theorem confirmedAtOverlap (samples : List Sample) (t : Nat)
    (ok : samples.all confirmed = true)
    (overlap : ∀ s ∈ samples, s.first ≤ t ∧ t ≤ s.last)
    (stable : ∀ s ∈ samples, ∀ i j k, i ≤ j → j ≤ k →
      s.read i = s.read k → s.read i = s.read j) :
    ∀ s ∈ samples, s.valid (s.read t) = true := by
  intro s member
  have h := List.all_eq_true.mp ok s member
  simp [confirmed] at h
  obtain ⟨a, b⟩ := overlap s member
  rw [← stable s member _ _ _ a b h.2]
  exact h.1

-- worktree_cleanup.tracked_files_visible partitions ls-files -v flags.
inductive IndexFlag where
  | visible | assumeUnchanged | skipWorktree
  deriving DecidableEq

def clean (emptyStatus : Bool) (flags : List IndexFlag) : Bool :=
  emptyStatus && !(flags.any (fun f => f == .assumeUnchanged || f == .skipWorktree))

theorem cleanIff (emptyStatus : Bool) (flags : List IndexFlag) :
    clean emptyStatus flags = true ↔ emptyStatus = true ∧ ∀ f ∈ flags, f = .visible := by
  have visible (f : IndexFlag) :
      (f ≠ .assumeUnchanged ∧ f ≠ .skipWorktree) ↔ f = .visible := by
    cases f <;> simp
  simp [clean, List.any_eq_false, visible]

-- Git can also succeed without advancing a ref when it already equals the
-- requested token. Separate operation IDs must produce distinct commit IDs.
def acceptedPush (expected desired current : Nat) : Bool :=
  current == desired || current == expected

theorem staleWriterRejected (old winner other : Nat)
    (advanced : winner ≠ old) (distinct : winner ≠ other) :
    acceptedPush old other winner = false := by
  simp [acceptedPush, advanced, distinct]

-- claim.valid_metadata compares UTF-16LE byte length with the JS string limit.
-- Each scalar uses one or two code units. Invalid Unicode is rejected separately.
def units (c : Char) := if c.toNat ≤ 65535 then 1 else 2
def byteLength (cs : List Char) := (cs.map (fun c => 2 * units c)).sum

theorem scopeBound (cs : List Char) :
    byteLength cs ≤ 400 ↔ (cs.map units).sum ≤ 200 := by
  have twice : byteLength cs = 2 * (cs.map units).sum := by
    induction cs with
    | nil => simp [byteLength]
    | cons c cs ih =>
      simp [byteLength] at ih ⊢
      omega
  omega

-- project-release.checkRelease consumes each matching staged attachment once.
-- Names are unique and an asset ID represents the complete validated tuple.
def complete : List Nat → List Nat → Bool
  | missing, [] => missing.isEmpty
  | missing, a :: rest => missing.contains a && complete (missing.erase a) rest

theorem exactAssets (expected actual : List Nat) :
    complete expected actual = true ↔ actual.Perm expected := by
  induction actual generalizing expected with
  | nil => simp [complete]
  | cons a rest ih =>
    simp only [complete, Bool.and_eq_true, List.contains_iff_mem, ih]
    constructor
    · rintro ⟨h, p⟩
      exact (p.cons a).trans (List.perm_cons_erase h).symm
    · intro p
      have h := p.subset (List.mem_cons_self (a := a) (l := rest))
      exact ⟨h, (List.perm_cons a).mp (p.trans (List.perm_cons_erase h))⟩

-- release-flow.refresh preserves the validated set on the final read.
theorem refreshedAssets (expected initial final : List Nat)
    (checked : complete expected initial = true) (fresh : final = initial) :
    final.Perm expected := by
  rw [fresh]
  exact (exactAssets _ _).mp checked

end Delivery
