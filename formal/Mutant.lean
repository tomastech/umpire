import Std

structure Trial where
  expected : String
  actual : Option String

def trialMatches (t : Trial) : Bool := t.actual == some t.expected

def accepts : List Trial → Bool
  | [] => false
  | t :: rest => trialMatches t || rest.all trialMatches

theorem accepts_iff (ts : List Trial) :
    accepts ts = true ↔ ts ≠ [] ∧ ∀ t ∈ ts, t.actual = some t.expected := by
  cases ts with
  | nil => simp [accepts]
  | cons t rest => simp [accepts, trialMatches, List.all_eq_true]

def vectors : Nat → List (List Trial)
  | 0 => [[]]
  | n + 1 => [[]] ++ [some "x", some "y", none].flatMap
      (fun a => (vectors n).map (fun ts => ⟨"x", a⟩ :: ts))

def encode (t : Trial) : String :=
  match t.actual with
  | none => "e"
  | some a => if a == t.expected then "p" else "f"

def main : IO Unit := do
  for ts in vectors 3 do
    IO.println ("VECTOR " ++ String.join (ts.map encode) ++ "=" ++ toString (accepts ts))
