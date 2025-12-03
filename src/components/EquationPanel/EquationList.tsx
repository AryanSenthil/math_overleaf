import { Equation } from "./Equation";
import type { Equation as EquationType } from "../../types";

interface EquationListProps {
  equations: EquationType[];
}

export function EquationList({ equations }: EquationListProps) {
  if (equations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400">
        <p className="text-sm italic">Equations will appear here</p>
      </div>
    );
  }

  return (
    <div>
      {equations.map((eq, index) => {
        const prevEq = index > 0 ? equations[index - 1] : null;
        const isNewGroup = prevEq && prevEq.sourceMsg !== eq.sourceMsg;

        return (
          <div key={eq.id}>
            {isNewGroup && (
              <div className="flex justify-center my-4">
                <div className="w-24 h-0.5 bg-gray-800"></div>
              </div>
            )}
            <Equation
              number={eq.number}
              latex={eq.latex}
              label={eq.label}
            />
          </div>
        );
      })}
    </div>
  );
}
