import { is } from 'bpmn-js/lib/util/ModelUtil';

/** pg-bpm читает execution по локальному имени атрибута XML, в том числе pdl:execution. */
export function isLocalProcessElement(node: any): boolean {
  for (let parent = node; parent; parent = parent.$parent) {
    if (is(parent, 'bpmn:Process')) {
      return Object.entries(parent.$attrs ?? {}).some(([name, value]) =>
        (name === 'execution' || name.endsWith(':execution')) && value === 'local',
      );
    }
  }
  return false;
}

export function isLocalScope(node: any): boolean {
  return (node?.$type === 'bpmn:CallActivity' || node?.$type === 'bpmn:SubProcess') && isLocalProcessElement(node);
}

export function isCollectionName(value: string): boolean {
  return /^\p{Lu}[\p{L}\p{Nd}_]*$/u.test(value);
}
