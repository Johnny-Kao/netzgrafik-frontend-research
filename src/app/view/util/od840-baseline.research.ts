// Research-only reference copied from upstream 34ce5f7, not production code.
import {Vertex} from "./origin-destination-graph";

// Given a graph (adjacency list), and vertices in topological order, return the
// shortest paths (and connections) from a given node to other nodes. Each
// result entry is [cost, connections, trainrunSectionIds].
export const computeBaselinePaths = (
  from: number,
  neighbors: Map<Vertex, [Vertex, number][]>,
  vertices: Vertex[],
  tsSuccessor: Map<number, number>,
  sectionExpansion?: Map<number, number[]>,
): Map<number, [number, number, number[]]> => {
  const tsPredecessor = new Map<number, number>();
  tsSuccessor.forEach((v, k) => {
    tsPredecessor.set(v, k);
  });
  // Maps each reached nodeId to its arrival "convenience" vertex.
  const destinations = new Map<number, Vertex>();
  // Maps each vertex to its best predecessor, for path reconstruction.
  const prev = new Map<Vertex, Vertex>();
  const res = new Map<number, [number, number, number[]]>();
  const dist = new Map<Vertex, [number, number]>();
  let started = false;
  vertices.forEach((vertex) => {
    // First, look for our start node.
    if (!started) {
      if (from === vertex.nodeId && vertex.isDeparture === true && vertex.time === undefined) {
        started = true;
        dist.set(vertex, [0, 0]);
      } else {
        return;
      }
    }
    // We found an end node.
    if (
      vertex.isDeparture === false &&
      vertex.time === undefined &&
      dist.get(vertex) !== undefined &&
      vertex.nodeId !== from
    ) {
      destinations.set(vertex.nodeId, vertex);
    }
    const neighs = neighbors.get(vertex);
    if (neighs === undefined || dist.get(vertex) === undefined) {
      return;
    }
    // The shortest path from the start node to this vertex is a shortest path from the start node to a neighbor
    // plus the weight of the edge connecting the neighbor to this vertex.
    neighs.forEach(([neighbor, weight]) => {
      const alt = dist.get(vertex)[0] + weight;
      const prevDist = dist.get(neighbor);
      if (prevDist === undefined || alt <= prevDist[0]) {
        let connection = 0;
        let successor = tsSuccessor;
        if (vertex.trainrunId < 0) {
          successor = tsPredecessor;
        }
        if (
          vertex.trainrunId !== undefined &&
          neighbor.trainrunId !== undefined &&
          (vertex.trainrunId !== neighbor.trainrunId ||
            (successor.get(vertex.trainrunSectionId) !== neighbor.trainrunSectionId &&
              vertex.isDeparture === false))
        ) {
          connection = 1;
        }
        const newConnections = dist.get(vertex)[1] + connection;
        // We use the connections count as a tiebreaker for paths with equal
        // cost.
        if (prevDist === undefined || alt < prevDist[0] || newConnections < prevDist[1]) {
          dist.set(neighbor, [alt, newConnections]);
          prev.set(neighbor, vertex);
        }
      }
    });
  });

  // Walk back through prev to collect the trainrun section IDs forming each
  // path. A section edge goes from a departure vertex to an arrival vertex, so
  // we record the section ID whenever we step from an arrival back to a
  // departure.
  destinations.forEach((destVertex, nodeId) => {
    const [cost, connections] = dist.get(destVertex);
    const tsIds: number[] = [];
    let current = destVertex;
    while (prev.has(current)) {
      const predecessor = prev.get(current);
      if (
        predecessor.isDeparture &&
        !current.isDeparture &&
        current.trainrunSectionId !== undefined
      ) {
        const expanded = sectionExpansion?.get(current.trainrunSectionId);
        if (expanded) {
          tsIds.push(...expanded);
        } else {
          tsIds.push(current.trainrunSectionId);
        }
      }
      current = predecessor;
    }
    res.set(nodeId, [cost, connections, tsIds.reverse()]);
  });
  return res;
};
