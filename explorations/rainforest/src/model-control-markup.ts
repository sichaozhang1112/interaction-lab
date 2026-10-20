export const modelControlMarkup = `        <details open>
          <summary>光源</summary>
          <div class="material-presets" role="group" aria-label="光源类型">
            <button data-light-mode="directional" aria-pressed="true">
              方向光
            </button>
            <button data-light-mode="diffuse" aria-pressed="false">
              柔和散射光
            </button>
          </div>
          <div id="lighting-controls"></div>
          <button
            id="reset-lighting"
            data-action-icon="reset"
            aria-label="重置光源"
          ></button>
        </details>
        <details open>
          <summary>材质</summary>
          <div class="material-presets" role="group" aria-label="材质选择">
            <button data-material="glass" aria-pressed="true">玻璃</button
            ><button data-material="acrylic" aria-pressed="false">亚克力</button
            ><button data-material="plastic" aria-pressed="false">
              透明塑料
            </button>
          </div>
          <div id="material-controls"></div>
          <details class="translucency-group" open>
            <summary>通透显影</summary>
            <div id="translucency-controls"></div>
            <button id="reset-translucency" data-action-icon="reset" aria-label="重置通透显影"></button>
          </details>
        </details>
`;
