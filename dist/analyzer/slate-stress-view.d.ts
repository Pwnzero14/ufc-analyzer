import { type StressRounds, type StressWager } from '../services/slate-stress.js';
type Fight = {
    key: string;
    name: string;
    rounds: StressRounds;
};
export declare function slateStressView(card: string, fights: readonly Fight[], wagers: readonly StressWager[]): {
    html: string;
    mount: (el: HTMLElement) => void;
};
export {};
//# sourceMappingURL=slate-stress-view.d.ts.map