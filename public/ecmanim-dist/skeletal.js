// `@johnhenry/ecmanim/skeletal`: skeletal animation (epic #61). Kept out of the
// root barrel so the root export surface / bundle stays stable; it can be
// re-exported from "." later without a break.
export { SkeletonModel, ROOT_JOINT, lerpPose, wrapAngle } from "./mobject/skeleton_model.js";
export { Skeleton } from "./mobject/skeleton.js";
export { PoseTween, PoseLibrary, poseTrack } from "./animation/pose.js";
export { solveTwoBone, solveFABRIK, IKChain, ikTarget, ikTargetXY } from "./mobject/ik.js";
export { breakdown, blendToNeighbor, relax, push, applyPoseOp, insertBreakdown } from "./animation/pose_ops.js";
export { Clip } from "./mobject/clip.js";
export { loadStickNodes, parseStickNodes, StickNodesParseError } from "./loaders/sticknodes_loader.js";
export { ConstraintSet, MAX_WEIGHTED_ANCHORS } from "./mobject/skeleton_constraints.js";
export { rigToJSON, rigFromJSON, RIG_JSON_VERSION } from "./mobject/skeleton_json.js";
//# sourceMappingURL=skeletal.js.map