// Partition each array item into a group of chunks with siblings
//
//
// list - the array
// len - the partition length
// count - how many partitions to create
// start - the start list index
//
// Example:
//
//  partition([1, 2, 3], 2, 3)
//  // [1, 2], [2, 3], [3, 1]
//
const partition = (list, len, count, start = 0) => {
  const out = [];
  for (let index = 0; index < count; index++) {
    out.push(chunk(list, start + index, len));
  }

  return out;
};
// Split an array into a chunk, starting over at the beginning if the
// length exceeds the length of the array
//
// arr - The array to operate on
// start - starting index
// len - length of chunk
const chunk = (list, start, len) => {
  start = start % list.length;
  const arr = [...list];
  if (start + len <= arr.length) return arr.slice(start, start + len);

  const len2 = start + len - arr.length;
  return [arr.slice(start, start + len), arr.slice(0, len2)].flat();
};

const rotate = (arr, offset) => {
  const items = arr.slice();
  const els = items.splice(offset);
  return [...els, ...items];
};

const xmlns = "http://www.w3.org/2000/xmlns/";
const xlinkns = "http://www.w3.org/1999/xlink";
const svgns = "http://www.w3.org/2000/svg";
function serialize(svg) {
  svg = svg.cloneNode(true);
  const fragment = window.location.href + "#";
  const walker = document.createTreeWalker(
    svg,
    NodeFilter.SHOW_ELEMENT,
    null,
    false
  );
  while (walker.nextNode()) {
    for (const attr of walker.currentNode.attributes) {
      if (attr.value.includes(fragment)) {
        attr.value = attr.value.replace(fragment, "#");
      }
    }
  }
  svg.setAttributeNS(xmlns, "xmlns", svgns);
  svg.setAttributeNS(xmlns, "xmlns:xlink", xlinkns);
  const serializer = new window.XMLSerializer();
  const string = serializer.serializeToString(svg);
  return new Blob([string], { type: "image/svg+xml" });
}

const getSVGFile = (el, name) => {
  var svgBlob = serialize(el);
  var svgUrl = URL.createObjectURL(svgBlob);
  var downloadLink = document.createElement("a");
  downloadLink.href = svgUrl;
  downloadLink.download = `${name || Date.now()}.svg`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
};

// A position's shape repeats every 12 frets, so a long neck can show it twice
// (or a sliver of it at the nut plus the whole box higher up). Keep one box:
// split the notes at the widest gap between the frets they use, and keep the
// side with more notes, the lower one on a tie.
//
// notes - fretboard notes, each with a `fret`
//
// Example:
//
//  oneBox(frets [3, 4, 5, 6, 15]) // the notes on frets 3 to 6
//
const BOX_SPAN = 7;

const oneBox = (notes) => {
  const used = [...new Set(notes.map((note) => note.fret))].sort((a, b) => a - b);
  if (used.length < 2 || used.at(-1) - used[0] <= BOX_SPAN) return notes;

  let split = used[1];
  let widest = used[1] - used[0];
  for (let i = 2; i < used.length; i++) {
    if (used[i] - used[i - 1] > widest) {
      widest = used[i] - used[i - 1];
      split = used[i];
    }
  }

  const lower = notes.filter((note) => note.fret < split);
  const upper = notes.filter((note) => note.fret >= split);
  return upper.length > lower.length ? upper : lower;
};

export { partition, chunk, rotate, getSVGFile, oneBox };
