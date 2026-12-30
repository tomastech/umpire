import Std

namespace Tracking
variable {V : Type}

-- Nonempty paths point from an item to its finish prerequisites.
inductive Path (r : V → V → Prop) : V → V → Prop where
  | one {a b} : r a b → Path r a b
  | more {a b c} : Path r a b → r b c → Path r a c

-- "other" contains the retained child and blocker links. The recursive SQL
-- query seeds S with x's children and new blockers, then follows other.
-- A successful traversal excludes x and its proposed parent from S.
theorem preservesFinishOrder (other new : V → V → Prop) (x : V)
    (parent S : V → Prop)
    (acyclic : ∀ a, ¬ Path other a a)
    (edit : ∀ a b, a ≠ x → new a b → other a b ∨ (parent a ∧ b = x))
    (seeds : ∀ b, new x b → S b)
    (closed : ∀ a b, S a → other a b → S b)
    (miss : ¬ S x) (noParent : ∀ a, S a → ¬ parent a) :
    ∀ a, ¬ Path new a a := by
  have inside : ∀ a b, S a → new a b → other a b := by
    intro a b sa edge
    have ne : a ≠ x := fun h => miss (h ▸ sa)
    exact (edit a b ne edge).resolve_right (fun h => noParent a sa h.1)
  have keep : ∀ {a b}, Path new a b → S a → Path other a b ∧ S b := by
    intro a b path
    induction path with
    | one edge =>
      intro sa
      have e := inside _ _ sa edge
      exact ⟨.one e, closed _ _ sa e⟩
    | more _ edge ih =>
      intro sa
      obtain ⟨p, sb⟩ := ih sa
      have e := inside _ _ sb edge
      exact ⟨.more p e, closed _ _ sb e⟩
  have fromX : ∀ {b}, Path new x b → S b := by
    intro b path
    induction path with
    | one e => exact seeds _ e
    | more _ e ih => exact closed _ _ ih (inside _ _ ih e)
  have split : ∀ {a b}, Path new a b → Path other a b ∨ S b ∨ b = x := by
    intro a b path
    induction path with
    | one edge =>
      by_cases h : a = x
      · exact .inr (.inl (seeds _ (h ▸ edge)))
      · cases edit _ _ h edge with
        | inl e => exact .inl (.one e)
        | inr hp => exact .inr (.inr hp.2)
    | @more j k _ edge ih =>
      by_cases h : j = x
      · exact .inr (.inl (seeds _ (h ▸ edge)))
      · cases edit _ _ h edge with
        | inr hp => exact .inr (.inr hp.2)
        | inl e =>
          cases ih with
          | inl p => exact .inl (.more p e)
          | inr hj => exact .inr (.inl (closed _ _ (hj.resolve_right h) e))
  intro a path
  cases split path with
  | inl p => exact acyclic a p
  | inr ha =>
    cases ha with
    | inl sa => exact acyclic a (keep path sa).1
    | inr eq => subst a; exact miss (fromX path)

theorem Path.trans {r : V → V → Prop} {a b c : V}
    (ab : Path r a b) (bc : Path r b c) : Path r a c := by
  induction bc with
  | one e => exact .more ab e
  | more _ e ih => exact .more ih e

-- A sink for the transitive closure also has no direct outstanding blocker.
theorem runnable {r : V → V → Prop} (acyclic : ∀ a, ¬ Path r a a)
    (pending : List V) (ne : pending ≠ []) :
    ∃ a ∈ pending, ∀ b ∈ pending, ¬ Path r a b := by
  classical
  induction pending with
  | nil => contradiction
  | cons a xs ih =>
    by_cases empty : xs = []
    · subst xs
      exact ⟨a, by simp, by simpa using acyclic a⟩
    obtain ⟨p, mem, sink⟩ := ih empty
    by_cases h : Path r p a
    · refine ⟨a, by simp, ?_⟩
      intro b member path
      rcases List.mem_cons.mp member with rfl | m
      · exact acyclic _ path
      · exact sink b m (h.trans path)
    · refine ⟨p, by simp [mem], ?_⟩
      intro b member
      rcases List.mem_cons.mp member with rfl | m
      · exact h
      · exact sink b m

-- Every finite set of remaining tasks has a permutation in which no task
-- waits for a later task. Other eligibility checks are held fixed.
theorem finishOrder {r : V → V → Prop} (acyclic : ∀ a, ¬ Path r a a)
    (pending : List V) :
    ∃ order, List.Perm order pending ∧ order.Pairwise (fun a b => ¬ r a b) := by
  classical
  by_cases empty : pending = []
  · exact ⟨[], by simp [empty], by simp⟩
  obtain ⟨a, mem, sink⟩ := runnable acyclic pending empty
  obtain ⟨tail, perm, valid⟩ := finishOrder acyclic (pending.erase a)
  have order := (perm.cons a).trans (List.perm_cons_erase mem).symm
  refine ⟨a :: tail, order, List.pairwise_cons.mpr ⟨?_, valid⟩⟩
  intro b m edge
  exact sink b (order.subset (by simp [m])) (.one edge)
termination_by pending.length
decreasing_by
  classical
  rw [List.length_erase_of_mem mem]
  have := List.length_pos_of_mem mem
  omega

-- The store compares the exact serialized values it would persist.
def nextRevision (r : Nat) (before after : String) :=
  if before = after then r else r + 1

theorem sameRevisionIff (r : Nat) (before after : String) :
    nextRevision r before after = r ↔ before = after := by
  by_cases h : before = after <;> simp [nextRevision, h]

def validPR (merged closed draft : Bool) :=
  !(merged && !closed) && !(merged && draft)

theorem mergedClosedReady (closed draft : Bool) :
    validPR true closed draft = true ↔ closed = true ∧ draft = false := by
  cases closed <;> cases draft <;> decide

-- Stage values are opaque, including any explicit override.
def workloadStage (closed pull draft : Bool) (stage : Option String) :=
  if closed then "done"
  else stage.getD (if pull && !draft then "in-review" else "backlog")

theorem readyInReview (override : Option String) :
    workloadStage false true false override = override.getD "in-review" := by
  rfl

-- Each nonempty label block has one of two distinguishable layouts.
-- After the fixed heading, the first space or newline selects a separator.
-- Each label is preceded by a space (inline) or two spaces and "- " (nested).
def labelBlock (sep : Char) (pad : List Char) (labels : List (List Char)) :=
  [sep].intercalate (labels.map (pad ++ ·))

theorem labelRoundTrip (sep : Char) (pad : List Char) (labels : List (List Char))
    (padSafe : sep ∉ pad) (safe : ∀ l ∈ labels, sep ∉ l) (nonempty : labels ≠ []) :
    ((labelBlock sep pad labels).splitOn sep).map (List.drop pad.length) = labels := by
  unfold labelBlock
  rw [List.splitOn_intercalate]
  · simp [List.map_map, Function.comp_def]
  · intro l hl
    obtain ⟨raw, mem, rfl⟩ := List.mem_map.mp hl
    simp [padSafe, safe raw mem]
  · simp [nonempty]

-- CRLF becomes LF, as does each unpaired CR. All other characters survive.
def normalize : List Char → List Char
  | [] => []
  | '\r' :: '\n' :: xs => '\n' :: normalize xs
  | '\r' :: xs => '\n' :: normalize xs
  | x :: xs => x :: normalize xs

theorem normalizeIdempotent (s : List Char) :
    normalize (normalize s) = normalize s := by
  induction s using normalize.induct with
  | case1 => rfl
  | case2 xs ih => simp [normalize, ih]
  | case3 xs _ ih => simp [normalize, ih]
  | case4 x xs _ h ih => simp [normalize, show x ≠ '\r' from h, ih]

end Tracking
