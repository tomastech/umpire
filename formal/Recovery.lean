import Std

namespace Recovery

-- One renewed receipt from the durable running write onward. Generation checks
-- exclude competing writers. An interrupted replacement leaves the old or new
-- document. Only successful readback changes the token and appends the batch.
inductive Status where
  | running | uncertain | succeeded
  deriving DecidableEq

structure Journal where
  status : Status
  claimVersion : Nat
  rows : List Nat
  deriving DecidableEq

inductive Event where
  | interrupt | recover | confirm
  deriving DecidableEq

def step (token : Nat) (batch : List Nat) (j : Journal) : Event → Journal
  | .interrupt => j
  | .recover => if j.status = .running then {j with status := .uncertain} else j
  | .confirm =>
    if j.status = .succeeded then j else ⟨.succeeded, token, j.rows ++ batch⟩

theorem terminal (token : Nat) (batch : List Nat) (events : List Event)
    (j : Journal) (done : j.status = .succeeded) :
    events.foldl (step token batch) j = j := by
  induction events with
  | nil => rfl
  | cons e _ ih => cases e <;> simp [step, done, ih]

-- The first confirmation closes the receipt, even with arbitrarily many
-- interruptions, restarts and repeated reads before and after the commit.
theorem atomicRecovery (token : Nat) (batch : List Nat) (events : List Event)
    (j : Journal) (openReceipt : j.status ≠ .succeeded) :
    let result := events.foldl (step token batch) j
    if Event.confirm ∈ events then
      result = ⟨.succeeded, token, j.rows ++ batch⟩
    else result.status ≠ .succeeded ∧ result.claimVersion = j.claimVersion ∧ result.rows = j.rows := by
  induction events generalizing j with
  | nil => simp [openReceipt]
  | cons e rest ih =>
    cases e with
    | confirm => simp [step, openReceipt, terminal]
    | interrupt => simpa [step] using ih j openReceipt
    | recover =>
      by_cases h : j.status = .running
      · simpa [step, h] using ih {j with status := .uncertain} (by simp)
      · simpa [step, h] using ih j openReceipt

-- Upgrading a split commit means that the entire marker batch is already
-- present. Confirming the pending receipt has an empty insertion delta.
theorem legacyRecovery (token : Nat) (prior markers : List Nat) (events : List Event)
    (readback : Event.confirm ∈ events) :
    events.foldl (step token []) ⟨.running, token, prior ++ markers⟩ =
      ⟨.succeeded, token, prior ++ markers⟩ := by
  have h := atomicRecovery token [] events ⟨.running, token, prior ++ markers⟩ (by simp)
  simpa [readback] using h

-- Counts are exact. Byte capacity assumes bounded encoded claim and refresh
-- sizes. Later unrelated writes after the receipt closes can consume that room.
theorem capacity (prior required bytes resources transient observed markers fresh : Nat)
    (rows : prior + 2 * required ≤ 500)
    (space : bytes + 1024 * (1 + resources) + 8192 * required ≤ 2097152)
    (intermediate : transient ≤ 1024 * (1 + resources))
    (readback : observed ≤ 1024 * (1 + resources))
    (markerSize : markers ≤ 4096 * required)
    (freshSize : fresh ≤ 4096 * required) :
    prior + required ≤ 500 ∧ prior + required + required ≤ 500 ∧
    bytes + transient ≤ 2097152 ∧ bytes + observed + markers + fresh ≤ 2097152 := by omega

-- One criterion at a fixed revision, in journal order, before timestamp sort.
inductive Evidence where
  | gap (time : Nat) | pass (time : Nat) | other (time : Nat)
  deriving DecidableEq

def append (acc : List Evidence) (e : Evidence) :=
  match e with
  | .gap _ => [e]
  | _ => acc ++ [e]

def suffix (entries : List Evidence) := entries.foldl append []

theorem beforeGapIrrelevant (old fresh : List Evidence) (t : Nat) :
    suffix (old ++ .gap t :: fresh) = suffix (.gap t :: fresh) := by
  simp [suffix, List.foldl_append, append]

def time : Evidence → Nat
  | .gap t | .pass t | .other t => t

-- A uniquely latest passing entry must strictly beat each other occurrence.
def accepts (entries : List Evidence) (now : Nat) :=
  ∃ t left right, suffix entries = left ++ Evidence.pass t :: right ∧ t ≤ now ∧
    ∀ e ∈ left ++ right, time e < t

theorem oldCannotClear (old : List Evidence) (t now : Nat) :
    ¬ accepts (old ++ [.gap t]) now := by
  rintro ⟨stamp, l, r, h, _⟩
  have m : Evidence.pass stamp ∈ suffix (old ++ [.gap t]) := by simp [h]
  rw [beforeGapIrrelevant] at m
  simp [suffix, append] at m

theorem freshRequired (old fresh : List Evidence) (gap now : Nat)
    (noLaterGap : ∀ t, Evidence.gap t ∉ fresh)
    (ready : accepts (old ++ .gap gap :: fresh) now) :
    ∃ t, Evidence.pass t ∈ fresh ∧ gap < t ∧ t ≤ now := by
  have expand : ∀ xs : List Evidence, (∀ t, Evidence.gap t ∉ xs) →
      ∀ acc, xs.foldl append acc = acc ++ xs := by
    intro xs
    induction xs with
    | nil => simp
    | cons e xs ih =>
      intro h acc
      have tail : ∀ t, Evidence.gap t ∉ xs := fun t m => h t (by simp [m])
      cases e with
      | gap t => exact False.elim (h t (by simp))
      | _ => simp [ih tail, append]
  obtain ⟨t, l, r, h, bound, latest⟩ := ready
  rw [beforeGapIrrelevant] at h
  simp only [suffix, List.foldl_cons, expand fresh noLaterGap, append, List.singleton_append] at h
  have winner : Evidence.pass t ∈ Evidence.gap gap :: fresh := by rw [h]; simp
  have marker : Evidence.gap gap ∈ l ++ Evidence.pass t :: r := by rw [← h]; simp
  exact ⟨t, by simpa using winner, latest (.gap gap) (by simpa using marker), bound⟩

inductive Phase where
  | complete | blocked | active
  deriving DecidableEq

def observe (p : Phase) (gap : Bool) :=
  if !gap || p == .complete then p else Phase.blocked

theorem completedStaysClosed (events : List Bool) :
    events.foldl observe .complete = .complete := by
  induction events with
  | nil => rfl
  | cons e _ ih => cases e <;> simp [observe, ih]

end Recovery
