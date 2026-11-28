import { Braces, createElement, Database, File, FileText, Type } from 'lucide';
import BaseRenderer from 'diagram-js/lib/draw/BaseRenderer';
import { black, getStrokeColor } from 'bpmn-js/lib/draw/BpmnRenderUtil';
import { getBusinessObject, is } from 'bpmn-js/lib/util/ModelUtil';
import { create as svgCreate } from 'tiny-svg';

const DECORATIONS = [
  { kind: 'database', label: 'База данных', icon: Database },
  { kind: 'document', label: 'Документ', icon: FileText },
  { kind: 'file', label: 'Файл', icon: File },
  { kind: 'json', label: 'JSON', icon: Braces },
  { kind: 'text', label: 'Текст', icon: Type },
];

class DecorationPalette {
  static $inject = ['palette', 'create', 'elementFactory', 'bpmnFactory'];

  constructor(
    palette: any,
    private create: any,
    private elementFactory: any,
    private bpmnFactory: any,
  ) {
    palette.registerProvider(300, this);
  }

  getPaletteEntries() {
    const group = 'decorations';
    const tools = DECORATIONS.map(({ kind, label, icon }) => {
      const start = (event: Event) => {
        const businessObject = this.bpmnFactory.create('bpmn:TextAnnotation', {
          text: label,
          'gobpm:decoration': kind,
        });
        const shape = this.elementFactory.createShape({ type: 'bpmn:TextAnnotation', businessObject, width: 144, height: 42 });
        this.create.start(event, shape);
      };
      const svg = createElement(icon, { width: 20, height: 20, 'aria-hidden': 'true' });
      return [`create.decoration-${kind}`, {
        group,
        title: `Декор: ${label}`,
        html: `<div class="entry decoration-entry" draggable="true">${svg.outerHTML}</div>`,
        action: { dragstart: start, click: start },
      }];
    });
    return (entries: Record<string, any>) => {
      const { 'create.group': createGroup, ...otherEntries } = entries;
      return {
        ...otherEntries,
        'decorations-separator': { group, separator: true },
        'decorations-title': { group, separator: true, html: '<div class="decoration-heading">Декор</div>' },
        ...(createGroup && { 'create.group': { ...createGroup, group } }),
        ...Object.fromEntries(tools),
      };
    };
  }
}

class DecorationRenderer extends BaseRenderer {
  static $inject = ['eventBus', 'bpmnRenderer'];

  constructor(eventBus: any, private bpmnRenderer: any) {
    super(eventBus, 1500);
  }

  private decoration(element: any) {
    if (element.labelTarget || !is(element, 'bpmn:TextAnnotation')) {
      return undefined;
    }
    const kind = getBusinessObject(element).get('gobpm:decoration');
    return DECORATIONS.find((decoration) => decoration.kind === kind);
  }

  canRender(element: any): boolean {
    return !!this.decoration(element);
  }

  drawShape(parentGfx: SVGElement, element: any, attrs?: any): SVGElement {
    const decoration = this.decoration(element)!;
    if (decoration.kind === 'text') {
      const text = svgCreate('g');
      text.setAttribute('data-decoration', decoration.kind);
      parentGfx.appendChild(text);
      const shape = this.bpmnRenderer.drawShape(text, element, attrs);
      // Оставляем штатную отрисовку текста, убираем скобку аннотации.
      text.querySelector('path')?.remove();
      return shape;
    }

    const iconSize = Math.min(20, element.height - 8, element.width / 3);
    const textWidth = element.width - iconSize - 8;
    const shape = this.bpmnRenderer.drawShape(parentGfx, {
      type: element.type,
      businessObject: element.businessObject,
      di: element.di,
      width: textWidth,
      height: element.height,
    }, attrs);
    const icon = createElement(decoration.icon, {
      x: textWidth,
      y: 4,
      width: iconSize,
      height: iconSize,
      stroke: getStrokeColor(element, black, attrs?.stroke),
      'data-decoration': decoration.kind,
    });
    parentGfx.appendChild(icon);
    return shape;
  }

  getShapePath(element: any): string {
    return this.bpmnRenderer.getShapePath(element);
  }
}

export default {
  __init__: ['decorationPalette', 'decorationRenderer'],
  decorationPalette: ['type', DecorationPalette],
  decorationRenderer: ['type', DecorationRenderer],
};
