import { open } from './harness.mjs';

const fixture = `<b:definitions xmlns:b="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:c="http://www.omg.org/spec/DD/20100524/DC" xmlns:d="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:pdl="https://pdl.local/bpmn" targetNamespace="https://pdl.local/bpmn">
  <b:process id="Sync" isExecutable="true" pdl:execution="local">
    <b:startEvent id="Start" />
    <b:dataObject id="PublicationPeople" isCollection="true" />
    <b:dataObject id="OtherPeople" isCollection="true" />
    <b:callActivity id="PublishSource" calledElement="PrepareProfile">
      <b:multiInstanceLoopCharacteristics isSequential="true">
        <b:loopDataInputRef>PublicationPeople</b:loopDataInputRef>
      </b:multiInstanceLoopCharacteristics>
    </b:callActivity>
    <b:boundaryEvent id="PublishError" attachedToRef="PublishSource"><b:errorEventDefinition /></b:boundaryEvent>
    <b:endEvent id="End" />
  </b:process>
  <d:BPMNDiagram><d:BPMNPlane bpmnElement="Sync">
    <d:BPMNShape bpmnElement="Start"><c:Bounds x="100" y="110" width="36" height="36" /></d:BPMNShape>
    <d:BPMNShape bpmnElement="PublishSource"><c:Bounds x="200" y="88" width="100" height="80" /></d:BPMNShape>
    <d:BPMNShape bpmnElement="PublishError"><c:Bounds x="250" y="150" width="36" height="36" /></d:BPMNShape>
    <d:BPMNShape bpmnElement="End"><c:Bounds x="370" y="110" width="36" height="36" /></d:BPMNShape>
  </d:BPMNPlane></d:BPMNDiagram>
</b:definitions>`;

export default async function (dist) {
  const h = await open({
    dist,
    files: { 'sync.bpmn': fixture },
    index: { processes: [{ id: 'PrepareProfile', name: 'Подготовка', path: 'prepare.bpmn' }], decisions: [], problems: {} },
  });
  const { page, check, field, mcp, openGroup, select } = h;
  try {
    await page.locator('.file').click();
    await page.waitForFunction(() => document.querySelector('.bjsl-button')?.textContent.includes('Проблем нет'));
    await select('PublishSource');
    await openGroup('Multi-instance');
    const collection = field('gobpm-loop-collection');
    check('свойства: показана коллекция из BPMN', (await collection.inputValue()) === 'PublicationPeople');
    await openGroup('Вызываемый процесс');
    check('свойства: показан локальный вызов из BPMN', (await field('gobpm-process-id').inputValue()) === 'PrepareProfile');
    const { result } = await mcp('describe', {});
    check('локальный вызов и его граничная ошибка проходят валидацию', result?.problems?.length === 0, JSON.stringify(result?.problems));
    check('MCP возвращает loopDataInputRef', result?.elements?.find((e) => e.id === 'PublishSource')?.loop?.loopDataInputRef === 'PublicationPeople');

    await collection.fill('');
    await page.waitForTimeout(400);
    await page.waitForSelector('.bjsl-button-error');
    const missing = await mcp('describe', {});
    check('валидация требует коллекцию', missing.result?.problems?.some((p) => p.id === 'PublishSource' && p.message.includes('loopDataInputRef')));
    await collection.fill('OtherPeople');
    await page.waitForTimeout(400);
    const xml = await h.save('sync.bpmn');
    check('выбор коллекции сохраняется в стандартном BPMN XML',
      /<(?:\w+:)?loopDataInputRef>OtherPeople<\//.test(xml) &&
      /<(?:\w+:)?dataObject id="OtherPeople" isCollection="true"/.test(xml) &&
      xml.includes('pdl:execution="local"') && xml.includes('calledElement="PrepareProfile"'));
    await page.locator('[data-tool="reload"]').click();
    await page.waitForFunction(() => document.querySelector('#status')?.textContent === 'Перезагружен sync.bpmn');
    await select('PublishSource');
    await openGroup('Multi-instance');
    check('коллекция сохраняется после повторного открытия', (await collection.inputValue()) === 'OtherPeople');

    await mcp('apply', { path: 'sync.bpmn', xml: xml.replace(' pdl:execution="local"', '') });
    await page.waitForSelector('.bjsl-button-error');
    const regular = await mcp('describe', {});
    check('в обычном go-bpm коллекцию по-прежнему отклоняет линтер',
      regular.result?.problems?.some((p) => p.id === 'PublishSource' && p.message.includes('по коллекции не поддерживается')));
  } catch (err) {
    check('исключение', false, err.message.split('\n')[0]);
  }
  return h.close();
}
