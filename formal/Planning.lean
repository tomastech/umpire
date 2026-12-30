import Std

namespace Planning

-- P1. One available, head-compatible check with known inputs. All attempts
-- cover it and are in newest-start order. No unrelated active work.
inductive Status where
  | pass | fail | infrastructure | cancelled | running | cancelling
  deriving DecidableEq

structure Run where
  status : Status
  start : Nat
  finish : Nat  -- ignored on active runs

def active (r : Run) := r.status == .running || r.status == .cancelling
def failed (r : Run) := r.status == .fail || r.status == .infrastructure

def currentPass (runs : List Run) : Option Run :=
  match runs.find? (fun r => r.status == .pass) with
  | none => none
  | some p =>
    if runs.any (fun r => r.status == .cancelled && decide (p.start ≤ r.start)) then none
    else some p

def reuse (runs : List Run) (fresh : Nat) : Bool :=
  if runs.any active then false else
  match currentPass runs with
  | none => false
  | some p => !(runs.any fun r => failed r && decide (p.start ≤ r.finish)) &&
              decide (fresh ≤ p.start)

def completed (runs : List Run) (fresh : Nat) : Bool :=
  runs.all (fun r => !(active r)) &&
  match currentPass runs with
  | none => false
  | some p => decide (fresh ≤ p.start) &&
              runs.all (fun r => !(failed r && decide (p.start ≤ r.finish)))

theorem reuseIffCompleted (runs : List Run) (fresh : Nat) :
    reuse runs fresh = true ↔ completed runs fresh = true := by
  cases h : currentPass runs <;>
    simp [reuse, completed, h, List.all_eq_true, List.any_eq_false, and_comm]
  intro _ _
  apply forall_congr'
  intro r
  apply forall_congr'
  intro _
  cases hfail : failed r <;> simp

theorem cancellationBlocks (runs : List Run) (p c : Run) (fresh : Nat)
    (first : runs.find? (fun r => r.status == .pass) = some p)
    (member : c ∈ runs) (cancel : c.status = .cancelled) (laterOrTied : p.start ≤ c.start) :
    currentPass runs = none ∧ reuse runs fresh = false ∧ completed runs fresh = false := by
  have hit : runs.any (fun r => r.status == .cancelled && decide (p.start ≤ r.start)) = true :=
    List.any_eq_true.mpr ⟨c, member, by simp [cancel, laterOrTied]⟩
  simp [reuse, completed, currentPass, first, hit]

-- P2. For simultaneous mutually covering attempts, distinct ranks represent
-- the ID order. Earlier reuse/join can independently charge a duplicate.
def simultaneous (ids : List Nat) (id : Nat) := ids.any fun i => decide (i < id)

theorem tieCountsAllButFirst (ids : List Nat) (winner : Nat) (member : winner ∈ ids)
    (first : ∀ i ∈ ids, winner ≤ i) :
    ∀ i ∈ ids, simultaneous ids i = true ↔ i ≠ winner := by
  intro i hi
  simp only [simultaneous, List.any_eq_true, decide_eq_true_eq]
  constructor
  · rintro ⟨j, hj, lt⟩
    have := first j hj
    omega
  · intro ne
    have := first i hi
    exact ⟨winner, member, by omega⟩

-- Duration is zero for unfinished attempts. This is the simultaneous-only
-- metric when no earlier attempt independently qualified for reuse or join.
theorem tieMilliseconds (ids : List Nat) (winner : Nat) (duration : Nat → Nat)
    (member : winner ∈ ids) (first : ∀ i ∈ ids, winner ≤ i) :
    (ids.map (fun i => if simultaneous ids i then duration i else 0)).sum =
    ((ids.filter (· != winner)).map duration).sum := by
  have rewriteIds :
      ids.map (fun i => if simultaneous ids i then duration i else 0) =
      ids.map (fun i => if i ≠ winner then duration i else 0) := by
    apply List.map_congr_left
    intro i hi
    simp [tieCountsAllButFirst ids winner member first i hi]
  rw [rewriteIds]
  clear rewriteIds first member
  induction ids with
  | nil => rfl
  | cons i ids ih => by_cases h : i = winner <;> simpa [h] using ih

-- S1. Git appends exactly one LF to the raw path, including any whitespace.
def gitRootPath (output : List Char) :=
  match output.reverse with
  | '\n' :: rest => rest.reverse
  | _ => output

theorem pathRoundTrip (path : List Char) : gitRootPath (path ++ ['\n']) = path := by
  simp [gitRootPath]

-- S2. Registered drivers contribute their execution tool to setup discovery.
inductive Driver where | mjs | py | ts

def interpreter : Driver → String
  | .mjs => "node"
  | .py => "python3"
  | .ts => "bun"

theorem interpreterDiscovered (registered : List Driver) (d : Driver) (h : d ∈ registered) :
    interpreter d ∈ registered.map interpreter ++ ["node"] ∧
    interpreter d ∈ ["bun", "node", "python3"] := by
  constructor
  · exact List.mem_append_left _ (List.mem_map_of_mem h)
  · cases d <;> decide

-- I1. UTF-16 lengths after redaction. Oversized messages keep 1,999
-- code units and one ellipsis. The fixed summary replaces the last slot.
def inspect (ready : Bool) (lengths : List Nat) (summary : Nat) :=
  (ready, if lengths.length > 300 then (lengths.take 299).map (min 2000) ++ [summary]
          else lengths.map (min 2000))

theorem inspectorBounds (ready : Bool) (lengths : List Nat) (summary : Nat)
    (short : summary ≤ 2000) :
    (inspect ready lengths summary).1 = ready ∧
    (inspect ready lengths summary).2.length = min 300 lengths.length ∧
    ∀ n ∈ (inspect ready lengths summary).2, n ≤ 2000 := by
  unfold inspect
  split <;> simp [-List.map_take, Nat.min_le_left, or_imp]
  · refine ⟨by omega, fun _ => ⟨fun _ _ _ => by omega, fun _ => by omega⟩⟩
  · omega

-- I2. Each evidence cost includes a comma and the complete UTF-8 JSON fact.
def select : List Nat → Nat → List Nat
  | [], _ => []
  | cost :: more, budget =>
    if cost ≤ budget then cost :: select more (budget - cost) else select more budget

theorem selectedWithinBudget (costs : List Nat) (budget : Nat) :
    (select costs budget).sum ≤ budget := by
  induction costs generalizing budget with
  | nil => simp [select]
  | cons c cs ih =>
    rw [select]
    split
    · rw [List.sum_cons]
      have := ih (budget - c)
      omega
    · exact ih budget

-- Empty envelope with UUID, 64 hex fingerprint and longest role is 163
-- bytes. The optional omission notice adds 51 ASCII bytes to the gate.
theorem evidenceInputFits (costs : List Nat) :
    (select costs (24000 - 512)).sum + 163 + 51 ≤ 24000 := by
  have := selectedWithinBudget costs (24000 - 512)
  omega

theorem gateFactRetained (gate : Nat) (short : gate ≤ 256) (costs : List Nat) :
    (select (gate :: costs) (24000 - 512)).head? = some gate := by
  rw [select]
  split
  · rfl
  · omega

-- Scout input is a separate envelope with two fixed facts and up to six
-- operation facts. The 256-byte bound assumes ASCII UUIDs and commit IDs.
theorem scoutInputFits (costs : List Nat) (count : costs.length ≤ 8)
    (short : ∀ c ∈ costs, c ≤ 256) : costs.sum + 163 ≤ 24000 := by
  have h : costs.sum ≤ costs.length * 256 := by
    clear count
    induction costs with
    | nil => simp
    | cons c cs ih =>
      simp only [List.sum_cons, List.length_cons]
      have := ih (fun n mem => short n (by simp [mem]))
      have := short c (by simp)
      omega
  omega

end Planning
